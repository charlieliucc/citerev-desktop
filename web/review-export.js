/* Export the completed results of one review page. Never starts analysis or navigation. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.CitationReviewExport=api;
})(typeof window==='object'?window:globalThis,function(root){
  'use strict';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // PDF extraction line breaks are layout artifacts in exported source excerpts.
  const quoteText=value=>String(value??'').replace(/\s*[\r\n\u2028\u2029]+\s*/g,' ').trim();
  // Only text and supported formatting cross the desktop export boundary.
  function textRuns(html){
    const template=root.document.createElement('template');template.innerHTML=html||'';
    template.content.querySelectorAll('script,style,.cm-pill,.citation-diff-key').forEach(el=>el.remove());
    template.content.querySelectorAll('div,p,br,li').forEach(el=>el.append('\n'));
    const runs=[];
    function visit(node,italic=false,literal=false){
      if(node.nodeType===3){
        const text=node.textContent;if(!text)return;
        const last=runs.at(-1);
        if(last&&Boolean(last.italic)===italic&&Boolean(last.literal)===literal)last.text+=text;
        else runs.push({text,...(italic?{italic:true}:{}),...(literal?{literal:true}:{})});
        return;
      }
      italic=italic||/^(I|EM)$/.test(node.nodeName)||node.style?.fontStyle==='italic'||node.style?.fontStyle==='oblique';
      literal=literal||node.getAttribute?.('translate')==='no';
      node.childNodes.forEach(child=>visit(child,italic,literal));
    }
    visit(template.content);
    while(runs.length){runs[0].text=runs[0].text.trimStart();if(runs[0].text)break;runs.shift();}
    while(runs.length){runs.at(-1).text=runs.at(-1).text.trimEnd();if(runs.at(-1).text)break;runs.pop();}
    return runs;
  }
  function quoteRuns(runs){
    // Normalize across run boundaries while retaining each surviving character's style.
    const text=runs.map(run=>run.text).join(''),breaks=[...text.matchAll(/\s*[\r\n\u2028\u2029]+\s*/g)];
    let offset=0;
    return runs.map(run=>{const start=offset;offset+=run.text.length;let value='',cursor=start;
      for(const match of breaks){const end=match.index+match[0].length;if(end<=start||match.index>=offset)continue;
        value+=text.slice(cursor,Math.max(cursor,match.index));if(match.index>=start)value+=' ';cursor=Math.min(offset,end);
      }
      return {...run,text:value+text.slice(cursor,offset)};
    }).filter(run=>run.text);
  }
  const runsHtml=runs=>runs.map(run=>{let html=esc(run.text);if(run.italic)html='<em>'+html+'</em>';return run.literal?'<span translate="no">'+html+'</span>':html;}).join('');
  const t=(value,data)=>root.CitationI18n?.text(value,data?.locale)||value;
  const title=data=>t((data.reportScope==='format'?'格式检查':'引用检查')+'问题清单',data);
  // Read the same version label as the current page (including the desktop print page).
  const version=()=>root.document?.querySelector('.cr-version')?.textContent.split('·')[0].trim()||'';
  let originalTitle=null;
  function groups(data){
    const items=data.reportScope==='format'?data.local.formatIssues:data.local.fullIssues;
    const open=items.filter(x=>!x.reviewStatus||x.reviewStatus==='open');
    return {primary:open.filter(x=>x.confidence!=='low'),low:open.filter(x=>x.confidence==='low'),handled:items.filter(x=>['resolved','ignored'].includes(x.reviewStatus))};
  }
  function chooseFormat(){
    return new Promise(resolve=>{
      const dialog=root.document.createElement('dialog');dialog.className='review-export-picker';dialog.setAttribute('aria-labelledby','reviewExportPickerTitle');
      dialog.innerHTML='<h2 id="reviewExportPickerTitle">导出所有批注</h2><p>包含当前检查的全部批注、人工备注和处理记录。请选择文件格式。</p><div class="review-export-picker-actions"><button type="button" class="td-btn" data-export-format="cancel">取消</button><button type="button" class="td-btn" data-export-format="docx">Word（.docx）</button><button type="button" class="td-btn primary" data-export-format="pdf" autofocus>PDF（.pdf）</button></div>';
      let format=null;dialog.addEventListener('click',event=>{const button=event.target.closest('[data-export-format]');if(button){format=button.dataset.exportFormat==='cancel'?null:button.dataset.exportFormat;dialog.close();}});
      dialog.addEventListener('close',()=>{dialog.remove();resolve(format);},{once:true});root.document.body.append(dialog);dialog.showModal();
    });
  }
  function plainText(html){
    const template=root.document.createElement('template');template.innerHTML=html||'';
    template.content.querySelectorAll('script,style,.cm-pill,.citation-diff-key').forEach(el=>el.remove());
    template.content.querySelectorAll('div,p,br,li').forEach(el=>el.append('\n'));
    return template.content.textContent.replace(/\n{3,}/g,'\n\n').trim();
  }
  function formatSummary(summary,locale){
    if(!summary)return '';
    const format=(template,values)=>root.CitationI18n?.format(template,values,locale)||template.replace(/\{(\d+)\}/g,(all,id)=>values[id]??all);
    const rule=name=>name==='APA 7th（内置）'?(root.CitationI18n?.text(name,locale)||name):name;
    const language=new Intl.DisplayNames([locale||root.CitationI18n?.locale||'zh-CN'],{type:'language'}).of(summary.language||'zh');
    const parts=[format('共 {1} 条参考文献',{1:summary.total})];
    if(summary.main)parts.push(format('按“{1}”检查 {2} 条',{1:rule(summary.mainRule),2:summary.main}));
    if(summary.separate)parts.push(format('{1}条目按“{2}”检查 {3} 条',{1:language,2:rule(summary.alternateRule||summary.chineseRule),3:summary.separate}));
    if(summary.skipped)parts.push(format('{1}条目跳过格式检查 {2} 条',{1:language,2:summary.skipped}));
    if(summary.consistencySkipped)parts.push(format('{1}条目跳过引用一致性检查 {2} 条',{1:language,2:summary.consistencySkipped}));
    if(summary.unchecked)parts.push(format('未启用格式检查 {1} 条',{1:summary.unchecked}));
    if(summary.uncertain)parts.push(format('语言待核对 {1} 条（按主规则检查）',{1:summary.uncertain}));
    return parts.join(' · ');
  }
  function render(data){
    const modeName=root.CitationI18n?.modeName(data.local.reviewOptions,data.local.ruleID,data.ruleName,data.reportScope,data.locale)||data.local.reviewOptions?.name||data.ruleName||'',appVersion=version();
    const {primary,low,handled}=groups(data);
    let number=0;
    const card=x=>`<article class="review-export-item"><header><span>${String(++number).padStart(2,'0')}</span><h3${x.literal?' translate="no"':''}>${esc(x.tag)}</h3>${['resolved','ignored'].includes(x.reviewStatus)?'<small>'+({resolved:'已解决（人工标记）',ignored:'已忽略'}[x.reviewStatus])+'</small>':''}</header>${x.page?'<p class="review-export-meta">原文页码 '+esc(x.page)+'（按导入记录）</p>':''}<dl>${x.quote?'<dt>原文</dt><dd class="review-export-quote" translate="no">'+(x.quoteRuns?.length?runsHtml(quoteRuns(x.quoteRuns)):esc(quoteText(x.quote)))+'</dd>':''}<dt>问题说明</dt><dd${x.literal||x.literalDescription?' translate="no"':''}>${x.descRuns?.length?runsHtml(x.descRuns):esc(x.desc)}</dd>${x.reviewNote?'<dt>人工备注</dt><dd class="review-export-note" translate="no">'+esc(x.reviewNote)+'</dd>':''}</dl></article>`;
    const section=(name,list,empty)=>`<section><h2>${name}<small>${list.length} 项</small></h2>${list.length?list.map(card).join(''):'<p class="review-export-meta">'+empty+'</p>'}</section>`;
    const markup=`<header class="review-export-heading"><p>CiteRev · 引用审查App${appVersion?' · '+esc(appVersion):''}</p><h1>${title(data)}</h1><strong translate="no">${esc(data.fileName||t('粘贴文档',data))}</strong><p><span translate="no">${esc(modeName)}</span> · ${esc(data.generatedAtISO?root.CitationI18n?.date(data.generatedAtISO,data.locale)||data.generatedAt:data.generatedAt)}</p></header><p class="review-export-summary">待处理 ${primary.length} 项　·　低置信度待核对 ${low.length} 项　·　处理记录 ${handled.length} 项</p>${data.local.formatSummary?'<p class="review-export-meta" translate="no">'+esc(formatSummary(data.local.formatSummary,data.locale))+'</p>':''}${section('待处理问题',primary,'当前页面没有待处理的高频问题，仍需人工核对。')}${low.length?section('低置信度 · 待人工核对',low,''):''}${section('处理记录',handled,'暂无处理记录。')}<footer>本清单仅包含当前页面已完成检查的问题与人工备注。请结合原文核对。</footer>`;
    return root.CitationI18n?.html(markup,data.locale)||markup;
  }
  function prepare(data){
    let report=root.document.getElementById('reviewExportDocument');
    if(!report){report=root.document.createElement('section');report.id='reviewExportDocument';root.document.body.append(report);}
    report.lang=data.locale||root.CitationI18n?.locale||root.document.documentElement?.lang||'zh-CN';
    report.innerHTML=render(data);if(originalTitle===null)originalTitle=root.document.title;
    root.document.title=(data.fileName?data.fileName.replace(/\.(?:pdf|docx)$/i,'')+'-':'')+title(data);
    root.document.body.classList.add('review-export-active');
  }
  function clear(){root.document.body.classList.remove('review-export-active');root.document.getElementById('reviewExportDocument')?.remove();if(originalTitle!==null){root.document.title=originalTitle;originalTitle=null;}}
  root.addEventListener?.('afterprint',clear);
  return Object.freeze({render,formatSummary,plainText,textRuns,runsHtml,quoteText,quoteRuns,prepare,clear,title,version,groups,chooseFormat,createDocx:data=>root.CitationReviewDocx.create(data)});
});
