(function(){
"use strict";
const $=id=>document.getElementById(id),input=$("documentInput"),message=$("inputMessage"),run=$("runReport");
let importedDocument=null, reportSnapshot=null, reportAbort=null, importAbort=null, importGeneration=0;
let basisItems=[];
const showMessage=(text,kind='ok',duration)=>window.CitationNotice.show(message,text,{kind,duration});
window.CitationFileDrop?.register($("wordFile"),importWord);
function invalidateReport(){window.CitationDecisionBasis?.close(false);basisItems=[];if(reportAbort)window.CitationNotice.hide(message);reportAbort?.abort();reportAbort=null;run.disabled=false;window.CitationAnalysis?.cancel("report");window.CitationRuleRuntime?.cancel?.();reportSnapshot=null;$("report").hidden=true;}
function cancelImport(){importGeneration++;importAbort?.abort();importAbort=null;}
function applyReportSnapshot(snapshot){
  if(snapshot.reportScope){window.CitationReviewExport.prepare(snapshot);return;}
  reportSnapshot=snapshot;
  window.CitationDecisionBasis?.close(false);basisItems=[];
  $("fullResults").innerHTML=confidenceIssueCards(snapshot.local.fullIssues,CitationReview.basicEnabled(snapshot.local.reviewOptions)?"未发现高频问题，仍需人工核对":"引用一致性检查未执行。");
  $("formatResults").innerHTML=confidenceIssueCards(snapshot.local.formatIssues,!CitationReview.formatEnabled(snapshot.local.reviewOptions)?"本次未执行格式检查。":"未发现高频问题，仍需人工核对");
  renderProcessingHistory(snapshot.local);
  bindLocateButtons();renderVerification(snapshot.verification);summary(snapshot.refCount,snapshot.local,snapshot.verification,snapshot.verificationIncluded,snapshot.verificationPending);
  if(snapshot.verificationPending)$("verifyResults").innerHTML='<div class="empty">本地分析已完成 · 联网核验进行中，结果尚未完成。</div>';
  else if(!snapshot.verificationIncluded)$("verifyResults").innerHTML='<div class="empty">本次未执行联网核验。</div>';
  $("printReport").disabled=Boolean(snapshot.verificationPending);
  renderDistribution(snapshot.distribution);
  const metadata=$("reportRule"),rule=document.createElement('span'),mode=document.createElement('span'),file=document.createElement('span');
  rule.textContent=snapshot.local.ruleID&&snapshot.local.ruleID!=='apa7'?snapshot.ruleName:window.CitationI18n.text(snapshot.ruleName);rule.setAttribute('translate','no');
  mode.textContent=window.CitationI18n.modeName(snapshot.local.reviewOptions,snapshot.local.ruleID,snapshot.ruleName);mode.setAttribute('translate','no');
  file.textContent=snapshot.fileName||window.CitationI18n.text('粘贴文档');file.setAttribute('translate','no');
  metadata.replaceChildren(document.createTextNode('检查规则：'),rule,document.createTextNode(' · '),mode,document.createTextNode(' · '),file,document.createTextNode(' · '+window.CitationI18n.date(snapshot.generatedAtISO||snapshot.generatedAt)));
  const handled=[...snapshot.local.fullIssues,...snapshot.local.formatIssues];
  metadata.append(document.createTextNode(' · 人工标记已解决 '+handled.filter(x=>x.reviewStatus==='resolved').length+' 项／已忽略 '+handled.filter(x=>x.reviewStatus==='ignored').length+' 项 · 人工纠正 '+(snapshot.local.manualCorrections?.length||0)+' 次'));
  $("formatDescription").textContent=!CitationReview.formatEnabled(snapshot.local.reviewOptions)?'引用格式检查未执行。':'按照 '+snapshot.ruleName+' 中启用的格式项检查';
  if(snapshot.local.formatSummary){$("formatDescription").textContent=window.CitationReviewExport.formatSummary(snapshot.local.formatSummary,window.CitationI18n.locale);$("formatDescription").setAttribute('translate','no');}else $("formatDescription").removeAttribute('translate');
  if(snapshot.local.system)CitationReview.showSystem(snapshot.local.system);
  $("report").hidden=false;
}
const sample=`Recent research shows that formative feedback improves student writing (Bader et al., 2019). Earlier work also reviewed major approaches to data clustering (Jain et al., 1999).

References
Bader, M., Burner, T., Hoem Iversen, S., & Varga, Z. (2019). Student perspectives on formative feedback as part of writing portfolios. Assessment & Evaluation in Higher Education, 44(7), 1017–1028. https://doi.org/10.1080/02602938.2018.1564812

Jain, A. K., Murty, M. N., & Flynn, P. J. (1999). Data clustering: A review. ACM Computing Surveys, 31(3), 264–323. https://doi.org/10.1145/331499.331504`;
const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function step(name,status,label){const e=document.querySelector(`[data-step="${name}"]`);e.className="pipe-step "+status;e.querySelector("em").textContent=label;}
function progress(n){$("progressFill").style.width=n+"%";}
function sections(){return CitationReferenceSplitter.splitDocumentSections(input.value);}
function refs(){const s=sections();return CitationReferenceSplitter.splitReferences(s.references).filter(x=>x.length>15);}
function stats(){const r=refs();$("inputStats").textContent=input.value.trim()?`${sections().found?"已定位参考文献区":"按参考文献列表处理"} · ${r.length} 条`:"等待输入";}
function issueCards(items,empty){
  return items.length?items.map(x=>{
    const basisIndex=basisItems.push(x)-1;
    const comparison=x.descRuns?.length&&!x.comparison?null:window.CitationConsistency?.renderIssueComparison(x);
    return `<div class="issue-card ${/缺失|不匹配/.test(x.tag)?"missing":""}"><h4><span${x.literal?' translate="no"':''}>${esc(x.tag)}</span>${x.reviewStatus==='resolved'?'<span class="report-review-status" data-status="resolved">已解决（人工标记）</span>':x.reviewStatus==='ignored'?'<span class="report-review-status" data-status="ignored">已忽略</span>':''}${x.page?`<span class="source-page">原文第 ${esc(x.page)} 页</span>`:""}</h4>${x.quote?`<blockquote>${comparison?.quoteHtml??(x.quoteRuns?.length?window.CitationReviewExport.runsHtml(x.quoteRuns):esc(x.quote))}</blockquote>`:""}<div class="issue-actions"><div class="desc"><span${x.literal?' translate="no"':''}>${comparison?.descHtml??(x.descRuns?.length?window.CitationReviewExport.runsHtml(x.descRuns):esc(x.desc))}</span>${x.reviewNote?'<p>备注：<span translate="no">'+esc(x.reviewNote)+'</span></p>':''}<div class="basis-entry-row"><button type="button" class="report-basis basis-help" data-basis-index="${basisIndex}" aria-haspopup="dialog"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M7.9 7.5a2.1 2.1 0 0 1 4.2 0c0 1.5-2.1 1.5-2.1 3"/><path d="M10 13.5v.5"/></svg><span>判定依据</span></button></div></div>${x.quote?`<button type="button" class="locate-source" data-quote="${esc(x.quote)}">定位原文</button>`:""}</div></div>`;
  }).join(""):`<div class="empty">✓ ${empty}</div>`;
}
function confidenceIssueCards(items,empty){
  const open=items.filter(x=>!x.reviewStatus||x.reviewStatus==='open'),primary=open.filter(x=>x.confidence!=="low"),low=open.filter(x=>x.confidence==="low");
  return issueCards(primary,low.length?"未发现高频问题，仍需人工核对":empty)+(low.length?`<details class="report-low-confidence"><summary>低置信度 · ${low.length} 项待人工核对</summary>${issueCards(low,"")}</details>`:"");
}
function renderProcessingHistory(local){
  const issues=[...local.fullIssues,...local.formatIssues],corrections=local.manualCorrections||[];
  let html=[['resolved','已解决（人工标记）'],['ignored','已忽略']].map(([status,title])=>{
    const list=issues.filter(x=>x.reviewStatus===status);
    return list.length?`<details class="report-handled" data-status="${status}"><summary>${title}<span class="report-handled-count">${list.length} 项</span></summary>${issueCards(list,"")}</details>`:'';
  }).join('');
  if(corrections.length)html+=`<details class="report-handled"><summary>人工调整<span class="report-handled-count">${corrections.length} 次</span></summary>${corrections.map(op=>`<div class="report-correction"><b>${esc({citation:'引用对应关系调整',split:'拆分参考文献',merge:'合并相邻参考文献',boundary:'确认条目边界'}[op.kind]||'人工调整')}</b>${op.raw?'<p>'+esc(op.raw)+'</p>':''}</div>`).join('')}</details>`;
  $("historyResults").innerHTML=html||'<div class="empty">暂无处理记录。</div>';
}
function primaryIssueCount(local){return [...local.fullIssues,...local.formatIssues].filter(x=>x.confidence!=="low"&&(!x.reviewStatus||x.reviewStatus==='open')).length;}
function locateOriginal(quote,reference=false,highlight=true){const s=reference?sections():null,from=s?.found?input.value.lastIndexOf(s.references):0,start=quote?input.value.indexOf(quote,Math.max(0,from)):-1;if(start<0){showMessage("未能在当前输入中定位该原文，内容可能已被修改。",'err');return;}input.focus();input.setSelectionRange(start,start+(highlight?quote.length:0));const before=input.value.slice(0,start),line=before.split("\n").length-1,total=Math.max(1,input.value.split("\n").length-1);input.scrollTop=Math.max(0,(input.scrollHeight-input.clientHeight)*(line/total)-input.clientHeight*.25);input.closest(".input-card")?.scrollIntoView({behavior:"smooth",block:"start"});showMessage(highlight?"已在输入框中选中对应原文。":"已跳转到参考文献列表相近位置。");}
function bindLocateButtons(){
  document.querySelectorAll(".locate-source, .citation-diff-jump").forEach(button=>button.addEventListener("click",()=>locateOriginal(button.dataset.quote||"",button.dataset.comparisonTarget==='reference',button.dataset.navigationStyle!=='underline')));
  document.querySelectorAll('.report-basis').forEach(button=>button.addEventListener('click',()=>{
    const item=basisItems[Number(button.dataset.basisIndex)],local=reportSnapshot?.local;if(!item||!local)return;
    const format=local.formatIssues.includes(item)||!item.check;
    const profile=local.referenceProfiles?.[item.referenceIndex]||{name:local.ruleName||reportSnapshot.ruleName,id:local.ruleID,version:local.ruleVersion};
    const basis=window.CitationDecisionBasis.describe({...item,issueScope:format?'format':'basic'},
      {refs:local.parsed,citations:local.citations,blocks:local.blocks,profile});
    window.CitationDecisionBasis.open(basis,{trigger:button,...(item.quote?{locate:()=>locateOriginal(item.quote,item.referenceIndex!=null)}:{})});
  }));
}
function citationChartLabel(label){
  const prefix="待核对：";
  return (label.startsWith(prefix)?"<span>"+prefix+"</span>":"")+'<span translate="no">'+esc(label.startsWith(prefix)?label.slice(prefix.length):label)+"</span>";
}
function renderDistribution(data){const target=$("distributionResults");target.innerHTML="";data.forEach((section,i)=>{const card=document.createElement("section");card.className="distribution-card";card.innerHTML=`<div class="distribution-head"><span>${String(i+1).padStart(2,"0")}</span><div><h4>${esc(section.title)}</h4><p>${esc(section.subtitle)}</p></div></div><div class="distribution-list"></div>`;const list=card.querySelector(".distribution-list"),max=Math.max(1,...section.items.map(x=>x.count));section.items.forEach((x,j)=>{const row=document.createElement("div");row.className="distribution-item";row.innerHTML=`<span class="distribution-rank">${j+1}</span><span class="distribution-label"${[2,5].includes(i)?' translate="no"':''}>${i===0?citationChartLabel(x.label):esc(x.label)}</span><span class="distribution-track"><i></i></span><strong>${x.count}</strong>`;row.querySelector("i").style.width=Math.max(6,Math.round(x.count/max*100))+"%";list.appendChild(row);});if(!section.items.length)list.innerHTML='<div class="empty">'+esc(section.emptyMessage||'暂无统计数据')+'</div>';target.appendChild(card);});}
function renderVerification(results){
  const candidateHtml=candidate=>{const r=candidate.record,url=window.CitationReportEngine.verificationRecordURL(r);return `<div class="notice"><b>候选：${esc(r.title)}</b><p translate="no">${esc([r.authors.join('、'),r.year,r.venue,r.doi?'DOI：'+r.doi:''].filter(Boolean).join(' · '))}</p><small>候选来源：${esc(candidate.sources.join(' / '))}</small>${url?` <a class="source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">查看候选来源 ↗</a>`:''}</div>`;};
  $("verifyResults").innerHTML=results.map((r,i)=>{
    const title=r.status==='request-error'?'请求失败':r.notice?'尚未确定对应文献':(r.status==='matched'?'✓ 已匹配':'需复核')+' · '+r.score+'%';
    const fields=(r.checks||[]).map(x=>`<tr><td>${esc(x.label)}</td><td translate="no">${esc(x.value)}</td><td><span class="field-status ${x.status}">${esc(x.statusText||(x.status==='match'?'✓':x.status==='review'?'需复核':x.status==='na'?'未提供／无法核验':'不一致'))}</span>${x.note?`<small>${esc(x.note)}</small>`:''}</td></tr>`).join('');
    const url=r.record?window.CitationReportEngine.verificationRecordURL(r.record):'';
    const body=r.notice?`<div class="notice">${esc(r.notice)}</div>${(r.candidates||[]).slice(0,5).map(candidateHtml).join('')}`:r.error?`<div class="error-box">${esc(r.error)}</div>`:`<table><thead><tr><th>字段</th><th>来源原信息</th><th>核验结论</th></tr></thead><tbody>${fields}</tbody></table><div class="evidence"><span>证据来源</span><b>${esc(r.sources.join(' · '))}</b></div>${url?`<a class="source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">查看来源记录 ↗</a>`:''}`;
    return `<article class="result ${r.status}"><h4>REF #${i+1} · ${title}</h4><div class="orig-quote"><span>原文引用</span><p>${esc(r.original)}</p></div>${r.query?.notice?`<div class="notice">${esc(r.query.notice)}</div>`:''}${body}</article>`;
  }).join('');
}
function summary(refCount,local,verification,verificationIncluded=true,pending=false){const review=verification.filter(x=>x.status!=="matched").length,matched=verification.length-review,failed=verification.filter(x=>x.status==="request-error").length;$("summaryCards").innerHTML=`<div class="summary-card"><span>参考文献</span><b>${refCount}</b><em>统一切分后的条目</em></div><div class="summary-card"><span>待处理全文与格式问题</span><b>${primaryIssueCount(local)}</b><em>建议逐项复核${[...local.fullIssues,...local.formatIssues].some(x=>x.confidence==="low"&&(!x.reviewStatus||x.reviewStatus==="open"))?" · 另有 "+[...local.fullIssues,...local.formatIssues].filter(x=>x.confidence==="low"&&(!x.reviewStatus||x.reviewStatus==="open")).length+" 项低置信度提示":""}</em></div><div class="summary-card"><span>来源需复核</span><b>${pending?"核验中":verificationIncluded?review:"未执行"}</b><em>${pending?"本地分析已完成":verificationIncluded?matched+" 条已匹配"+(failed?" · "+failed+" 条请求失败":""):"本次仅生成本地分析"}</em></div><div class="summary-card"><span>不同文中引用</span><b>${new Set(local.citations.map(c=>(c.correspondence==='matched'||c.manualConfirmed)&&c.refIDs?.length===1?'confirmed:'+c.refIDs[0]:'unresolved:'+c.system+':'+c.raw)).size}</b><em>按对应文献合并</em></div>`;return{review};}
async function generate(){
  if(run.disabled)return;
  if(!CitationReview.anyEnabled()){showMessage("请选择至少一项检查。","err");return;}
  await window.CitationRuleRuntime.ready;
  const useSource=importedDocument&&input.value===(importedDocument.fullText||importedDocument.text)&&(importedDocument.referenceBlocks?.length||importedDocument.bodyBlocks?.length);
  const s=useSource?{body:importedDocument.body??importedDocument.bodyText??'',references:importedDocument.references??importedDocument.referencesText??''}:sections(),r=useSource?(importedDocument.referenceBlocks||[]).map(b=>b.text):refs();
  if(!input.value.trim()||(!r.length&&!s.body.trim())){showMessage("请先输入含参考文献的内容。",'err');return;}
  const controller=new AbortController();reportAbort=controller;
  const fileName=importedDocument?.fileName||'',verificationIncluded=$("includeVerification").checked;
  run.disabled=true;showMessage("正在生成综合报告…","ok",0);
  $("pipeline").hidden=false;$("report").hidden=true;reportSnapshot=null;
  step("full","active","正在检查");step("format","","等待");step("verification","","等待");step("distribution","","等待");progress(5);
  try{
    const useImported=useSource&&importedDocument.referenceBlocks?.length===r.length;
    const local=await CitationReportEngine.localAnalysis(s.body,r,useImported?importedDocument.referenceBlocks:null,useImported?importedDocument.bodyBlocks:null,{signal:controller.signal});
    if(controller.signal.aborted)return;
    step("full","done",CitationReview.basicEnabled(local.reviewOptions)?`完成 · ${local.fullIssues.length} 项`:"引用一致性检查未执行。");progress(22);
    step("format","done",!CitationReview.formatEnabled(local.reviewOptions)?"引用格式检查未执行。":`完成 · ${local.formatIssues.filter(x=>x.confidence!=="low").length} 项${local.formatIssues.some(x=>x.confidence==="low")?" · "+local.formatIssues.filter(x=>x.confidence==="low").length+" 项低置信度":""}`);progress(42);
    const correctedRefs=local.blocks.map(b=>b.text);
    const localSnapshot={refCount:correctedRefs.length,local,verification:[],distribution:CitationReportEngine.distribution(local),ruleName:local.ruleName,fileName,generatedAt:new Date().toLocaleString(window.CitationI18n.locale),generatedAtISO:new Date().toISOString(),locale:window.CitationI18n.locale,verificationIncluded:false,verificationPending:verificationIncluded};
    applyReportSnapshot(localSnapshot);
    if(verificationIncluded)$("verifyResults").innerHTML='<div class="empty">本地分析已完成 · 联网核验进行中，结果尚未完成。</div>';
    step("verification","active",verificationIncluded?"正在连接公开索引":"本次跳过");
    const verification=verificationIncluded?await CitationReportEngine.verifyAll(correctedRefs,(done,total)=>step("verification","active",done<total?`正在核验 ${done+1} / ${total}`:"整理结果"),controller.signal):[];
    if(controller.signal.aborted)return;
    const review=verification.filter(x=>x.status!=="matched").length;
    step("verification","done",verificationIncluded?`完成 · ${review} 条需复核`:"未执行联网核验");progress(78);
    const distribution=CitationReportEngine.distribution(local);
    step("distribution","done","完成");progress(100);
    applyReportSnapshot({refCount:correctedRefs.length,local,verification,distribution,ruleName:local.ruleName,fileName,generatedAt:new Date().toLocaleString(window.CitationI18n.locale),generatedAtISO:new Date().toISOString(),locale:window.CitationI18n.locale,verificationIncluded});
    showMessage(`报告已生成：${correctedRefs.length} 条参考文献，${primaryIssueCount(local)} 项待处理本地问题。`);
  }catch(error){if(!controller.signal.aborted){showMessage("生成报告失败："+error.message,'err');}}
  finally{if(reportAbort===controller){run.disabled=false;reportAbort=null;}}
}
async function importWord(){
  cancelImport();invalidateReport();const generation=importGeneration,controller=new AbortController();importAbort=controller;
  const file=$("wordFile").files?.[0];if(!file)return;
  await window.CitationRuleRuntime.ready;if(controller.signal.aborted)return;
  const isPdf=/\.pdf$/i.test(file.name||"")||file.type==="application/pdf";
  showMessage("正在本地读取 "+file.name+" …","ok",0);
  try{
    const parse=()=>isPdf?CitationPdfImporter.parse(file,(page,total)=>{if(!controller.signal.aborted)showMessage(`正在本地解析 PDF：${page} / ${total} 页…`,"ok",0);},{signal:controller.signal,scope:'report-import'}):CitationReportEngine.parseDocx(file);
    const result=window.CitationAnalysis?await window.CitationAnalysis.parseFile(file,parse,{signal:controller.signal}):await parse();
    if(generation!==importGeneration||controller.signal.aborted)return;
    importedDocument={...result,fileName:file.name};input.value=result.text;stats();showMessage(isPdf?`PDF 已在本地解析完成，共 ${result.pageCount} 页。`:'Word 文档已在本地解析完成。');
    try{localStorage.setItem("cr_current_file",file.name);}catch(_){}
  }catch(error){if(!controller.signal.aborted&&generation===importGeneration)showMessage('导入失败：'+error.message,'err');}
  finally{if(generation===importGeneration)$("wordFile").value='';}
}
window.CitationReportPage=Object.freeze({run:generate,applyReportSnapshot,getReportSnapshot:()=>reportSnapshot,applyWorkspaceDocument(documentData){cancelImport();invalidateReport();importedDocument=documentData||null;input.value=documentData?.fullText||[documentData?.bodyText,documentData?.referencesText].filter(Boolean).join("\n\nReferences\n");stats();}});
async function exportCurrentReport(){
  if(!reportSnapshot||reportSnapshot.verificationPending)return;
  const snapshot=reportSnapshot;
  const button=$("printReport");button.disabled=true;
  try{
    await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(reportSnapshot!==snapshot)return;
    if(!window.CitationDesktop){window.print();return;}
    const result=await window.CitationDesktop.exportReportPdf({...snapshot,locale:window.CitationI18n.locale});if(result.ok)showMessage("PDF 已保存："+result.path);else if(!result.canceled)throw new Error(result.message);
  }
  catch(error){showMessage("导出失败："+error.message,'err');}
  finally{button.disabled=!reportSnapshot||Boolean(reportSnapshot.verificationPending);}
}
input.addEventListener("input",()=>{cancelImport();invalidateReport();importedDocument=null;stats();});$("loadSample").addEventListener("click",()=>{cancelImport();invalidateReport();importedDocument=null;input.value=sample;stats();});$("clearInput").addEventListener("click",()=>{cancelImport();invalidateReport();importedDocument=null;input.value="";stats();$("report").hidden=true;});$("importWord").addEventListener("click",()=>$("wordFile").click());$("wordFile").addEventListener("change",importWord);run.addEventListener("click",generate);$("printReport").addEventListener("click",exportCurrentReport);
if(window.CitationDesktop)$("printReport").textContent="导出 PDF";
window.addEventListener('cr:locale-change',()=>{if(reportSnapshot)applyReportSnapshot(reportSnapshot);});
window.addEventListener('cr:review-change',()=>{invalidateReport();showMessage('检查模式或检查项已切换，请重新生成报告。');});
window.addEventListener('cr:rule-ready',()=>{invalidateReport();showMessage('检查规则已切换，请重新生成报告。');});
window.addEventListener('cr:review-session-change',event=>{if(reportSnapshot?.local.reviewKey===event.detail.key){invalidateReport();showMessage('人工复核记录已更新，请重新生成报告。');}});
let printDetails=[];
window.addEventListener('beforeprint',()=>{printDetails=[...document.querySelectorAll('.report-handled,.report-low-confidence')].map(el=>[el,el.open]);for(const [el] of printDetails)el.open=true;});
window.addEventListener('afterprint',()=>{for(const [el,open] of printDetails)el.open=open;printDetails=[];});
window.addEventListener('pagehide',()=>{cancelImport();reportAbort?.abort();window.CitationAnalysis?.cancel('report');});
$("includeVerification").addEventListener('change',invalidateReport);stats();

})();
