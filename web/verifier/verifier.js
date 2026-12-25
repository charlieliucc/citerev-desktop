const isMacOSHost = document.documentElement.dataset.platform === 'macos' ||
  new URLSearchParams(window.location.search).get('platform') === 'macos';
if (new URLSearchParams(window.location.search).get('embed') === '1') {
  document.documentElement.classList.add('embed-mode');
}

const sample = `Bader, M., Burner, T., Hoem Iversen, S., & Varga, Z. (2019). Student perspectives on formative feedback as part of writing portfolios. Assessment & Evaluation in Higher Education, 44(7), 1017–1028. https://doi.org/10.1080/02602938.2018.1564812
[1] A. K. Jain, M. N. Murty, and P. J. Flynn, "Data clustering: a review," ACM Comput. Surv., vol. 31, no. 3, pp. 264-323, 1999, doi: 10.1145/331499.331504.
1. Tsien JZ. The memory engine of the brain. Nature. 2013;495(7441):295-297.
Bader, Michael, et al. "Student perspectives on formative feedback as part of writing portfolios." Assessment & Evaluation in Higher Education, vol. 44, no. 7, 2019, pp. 1017-1028.`;

const {normalizeBreaks,splitReferences,splitDocumentSections,groupReferenceLines,isReferenceEndHeading}=window.CitationReferenceSplitter;

function apaAuthor(given="",family=""){
  family=(family||"").trim();given=(given||"").trim();
  if(!family&&!given)return "";
  if(!family)return given;
  if(!given)return family;
  let inits=given.replace(/([A-Za-z])(?=[A-Z])/g,"$1. ").replace(/\./g,"").replace(/\s+/g," ").trim();
  inits=inits.split(/[\s.]+/).filter(Boolean).map(w=>w[0].toUpperCase()+".").join(" ");
  return `${family}, ${inits}`;
}
function nameToApa(n){
  n=(n||"").trim();if(!n)return "";
  if(n.includes(",")){const[fam,giv]=n.split(",");return apaAuthor((giv||"").replace(/\./g," ").trim(),fam.trim());}
  const parts=n.split(/[\s.]+/).filter(Boolean);
  const isInits=t=>/^[A-Z]{1,3}\.?$|^[A-Z](\.[A-Z]){1,2}\.?$/.test(t);
  if(parts.length>=2&&isInits(parts[parts.length-1])){ // 姓 + 末尾名首字母（Vancouver）
    const giv=parts[parts.length-1];const fam=parts.slice(0,-1).join(" ");
    return apaAuthor(giv.replace(/\./g," ").trim(),fam);
  }
  if(parts.length>=2&&isInits(parts[0])){ // 名首字母 + 姓（IEEE）
    const giv=parts[0];const fam=parts.slice(1).join(" ");
    return apaAuthor(giv.replace(/\./g," ").trim(),fam);
  }
  const fam=parts.pop();const giv=parts.join(" ");
  return apaAuthor(giv,fam);
}
// 仅从来源作者名中拆出「姓」用于比对；展示名保持来源原样，不转 APA（不同引文风格名缩写不同）
function splitFamily(n){
  n=(n||"").trim();if(!n)return "";
  if(n.includes(",")){const[fam]=n.split(",");return fam.trim();} // “姓, 名” 形态
  const parts=n.split(/[\s.]+/).filter(Boolean);
  if(parts.length<2)return n;
  const isInits=t=>/^[A-Z]{1,3}\.?$|^[A-Z](\.[A-Z]){1,2}\.?$/.test(t);
  if(isInits(parts[parts.length-1]))return parts.slice(0,-1).join(" "); // 名首字母在末尾
  if(isInits(parts[0]))return parts.slice(1).join(" "); // 名首字母在开头
  return parts[parts.length-1]; // 默认末段为姓（“名 姓”）
}
// 多样式识别：参照 referenceverify 第 4 步思路——先识别引用格式，再按格式抽字段
function detectStyle(text){
  const t=text.trim();
  if(/[㐀-鿿]/.test(t)) return "GB/T 7714（中文）";
  const parenYear=/\(\s*(?:19|20)\d{2}/.test(t);
  const quoted=/"[^"]{6,}"/.test(t)||/“[^”]{6,}”/.test(t);
  const volNo=/\bvol\.|\bno\.|\bpp\.|issue\s*\d/i.test(t);
  const hasSemi=/\;\s*\d/.test(t);
  const amp=/&(?:\s*amp;)?\s/.test(t);
  const bracket=/^\s*\[\d+\]/.test(t);
  const plainNum=/^\s*\d+\.\s/.test(t);
  const initialsFirst=/^(\s*\[?\d+\]?\.?\s*)?([A-Z]\.\s*)+[A-Z][a-z]+/.test(t);
  const famInit=/^\s*(?:\[\d+\]|\d+\.?\s*)?[A-Z][a-z]+\s+[A-Z]{1,3}\./.test(t);
  if(parenYear&&(amp||/,\s*(?:19|20)\d{2}\s*\)/.test(t))) return "APA";
  if(bracket&&quoted) return "IEEE";
  if(quoted&&volNo) return "MLA";
  if(initialsFirst) return "IEEE";
  if(bracket) return "IEEE";
  if((plainNum||bracket)&&(hasSemi||famInit)) return "Vancouver";
  if(plainNum&&famInit) return "Vancouver";
  if(parenYear) return "APA";
  if(hasSemi&&volNo) return "Vancouver";
  if(quoted) return "MLA / IEEE";
  if(volNo) return "Chicago / MLA";
  if(plainNum||bracket) return "IEEE / Vancouver";
  return "通用 / 未识别";
}
// DOI 抽取（第 4 步·分流依据）：命中则走精确查询，否则走标题模糊检索
function extractDOI(text){
  return window.CitationReportEngine.extractDOI(text);
}
// Section detection is shared with local review, reports and distribution.
function sliceArticle(text){const result=splitDocumentSections(text);return {found:result.found,body:result.body,references:result.references,bounds:result.bounds};}
// —— 段落级合并参考文献（对齐 index.html 的 getReferenceBlocks 思路）——
// 输入：refsParagraphs（每个元素是一个 <w:p> 段落，已含 .text）。
// 输出：合并后的条目数组。规则：
//   · 显式编号行（[n] / n. / n)）一定开启新条目；
//   · 否则，若当前段落看起来是上一条的“悬挂缩进续行”（开头非大写姓、且上一行未以句末标点结尾），则并入上一条；
//   · 其余情况（独立大写姓开头的新条目）开启新条目。
// 这样一条跨多段落的长文献不会被错误劈成两条（如 “Strijbos, J.-W., &” 被单独切出）。
function groupRefParagraphs(paras){
  return groupReferenceLines(paras,p=>p&&p.text).map(group=>group.map(p=>p.text).join(" "));
}
// 使用共享的 docxjs 导入器读取段落与格式。
const TRAILING_META_RE=/^\s*(word\s*count|words\s*:|page\s*count|pages\s*:|character\s*count|characters\s*:)/i;
function splitBodyAndReferences(paragraphs){
  const bounds=window.CitationReferenceSplitter?.findDocumentSectionBounds(paragraphs,p=>p&&p.text)||{found:false,headingIndex:-1,referenceStart:-1,referenceEnd:paragraphs.length,appendixIndex:-1};
  if(!bounds.found)return{found:false,refsParagraphs:[],headingText:""};
  let refParas=paragraphs.slice(bounds.referenceStart,bounds.referenceEnd);
  const filtered=refParas.filter(p=>!TRAILING_META_RE.test(p.text||""));
  return{found:true,refsParagraphs:filtered,headingText:paragraphs[bounds.headingIndex].text};
}
// 作者名归一（风格感知）：IEEE 用“名首字母+姓、逗号分隔、and 连最后”；APA/MLA 用“姓, 名”配对；Vancouver 用“姓 名首字母”
function normalizeAuthors(raw,style){
  if(!raw)return[];
  let s=raw.replace(/\bet\s+al\.?/i,"").replace(/\s*&\s*/g,", ").replace(/,\s*$/,"").trim();
  if(!s)return[];
  if((style&&style.startsWith("IEEE"))||(/^([A-Z]\.\s*)+[A-Z][a-z]+/.test(s)&&s.includes(","))){
    const parts=s.split(/,\s*and\s*|\s+and\s+|\s*,\s*/).map(x=>x.trim()).filter(Boolean);
    return parts.map(p=>{
      const toks=p.split(/\s+/).filter(Boolean);
      const fam=toks.pop();
      const giv=toks.join(" ");
      return apaAuthor(giv.replace(/\./g," ").trim(),fam);
    }).filter(Boolean);
  }
  const cs=s.split(/\s*,\s*/).map(x=>x.trim()).filter(Boolean);
  if(cs.length>=2&&/^[A-Z][a-z]{1,}$/.test(cs[0])){
    if(cs.length%2===0){
      const out=[];
      for(let i=0;i+1<cs.length;i+=2)out.push(apaAuthor(cs[i+1].replace(/\./g," ").trim(),cs[i]));
      return out;
    }
    if(cs.length===2)return[apaAuthor(cs[1].replace(/\./g," ").trim(),cs[0])];
  }
  if(cs.length>1&&!/^[A-Z][a-z]{1,}$/.test(cs[0]))return cs.map(x=>nameToApa(x));
  return[nameToApa(s)];
}
// 从“标题之后”的剩余文本中抽取 卷/期/页码/年份/期刊：兼容 Vancouver(x(y):z)、IEEE/MLA/Chicago(vol. x, no. y, pp. z)
function extractTail(tail){
  let t=tail;
  let volume="",issue="",pages="",year="";
  const m=t.match(/(\d{1,4})\s*\((\d{1,4})\)/);
  if(m){volume=m[1];issue=m[2];}
  const vol=t.match(/\bvol\.?\s*(\d{1,4})/i);if(vol&&!volume)volume=vol[1];
  const iss=t.match(/\b(?:no|nr|issue)\.?\s*(\d{1,4})/i);if(iss&&!issue)issue=iss[1];
  const pp=t.match(/\bpp?\.?\s*(\d+)\s*[-–—]\s*(\d+)/i);
  if(pp)pages=`${pp[1]}-${pp[2]}`;
  else{const ym=t.match(/:\s*(\d+)\s*[-–—]\s*(\d+)/);if(ym)pages=`${ym[1]}-${ym[2]}`;else{const art=t.match(/,\s*(\d{1,4})\s*,\s*(\d{2,6})(?=\s|\.|,|;|$)/);if(art){if(!volume)volume=art[1];pages=art[2];}}}
  if(!pages){const pr=t.match(/\b(\d{1,4})\s*[-–—]\s*(\d{1,4})\b/);if(pr)pages=`${pr[1]}-${pr[2]}`;}
  const y2=t.match(/(?:^|[^0-9])((?:19|20)\d{2})(?:[^0-9]|$)/);if(y2)year=y2[1];
  let v=t
    .replace(/\d{1,4}\s*\((\d{1,4})\)/g,"")
    .replace(/\bvol\.?\s*\d{1,4}\b/gi,"")
    .replace(/\b(?:no|nr|issue)\.?\s*\d{1,4}\b/gi,"")
    .replace(/\bpp?\.?\s*\d+\s*[-–—]\s*\d+/gi,"")
    .replace(/:\s*\d+\s*[-–—]\s*\d+/g,"")
    .replace(/;\s*(?:19|20)\d{2}/g,"")
    .replace(/,\s*\d{1,4}\s*[-–—]\s*\d{1,4}/g,"")
    .replace(/,\s*Advance online publication.*$/i,"")
    .replace(/\b(?:19|20)\d{2}\b\s*/g,"");
  v=v.split(",")
    .map(s=>s.replace(/;+/g,"").trim())
    .filter(s=>s&&!/^[.\s;:,\-–—]+$/.test(s))
    .join(", ")
    .replace(/\.\s*\.$/,".")
    .replace(/\s{2,}/g," ").trim();
  if(/^\d+$/.test(v))v="";
  return{venue:v,volume,issue,pages,year};
}
// APA / Chicago / MLA：作者. 标题. 期刊… 三类“散文式”格式共用一套解析
function parseProseStyle(work,style){
  let year="",authorsRaw="",title="",tail="";
  const q=work.match(/"([^"]{4,})"|“([^”]{4,})”/);
  const py=work.match(/\((\d{4}[a-z]?)\)/);
  if(q&&(!py||q.index<py.index)){
    title=q[1]||q[2];
    authorsRaw=work.slice(0,q.index).replace(/\bet\s+al\.?\s*/i,"").replace(/,\s*$/,"").trim();
    tail=work.slice(q.index+q[0].length).trim();
  }else if(py){
    year=py[1];
    authorsRaw=work.slice(0,py.index).replace(/[\s.]+$/,"").trim();
    const after=work.slice(py.index+py[0].length).replace(/^\.\s*/,"").trim();
    const dot=after.indexOf(". ");
    if(dot>0){title=after.slice(0,dot).replace(/\.$/,"").trim();tail=after.slice(dot+1).trim();}
    else{title=after.replace(/\.$/,"").trim();tail="";}
  }else{
    const segs=work.split(/\.\s+/).map(s=>s.trim()).filter(Boolean);
    authorsRaw=segs[0]||"";title=segs[1]||"";tail=segs.slice(2).join(". ");
  }
  const authors=normalizeAuthors(authorsRaw,style);
  const ex=extractTail(tail);
  if(!year)year=ex.year;
  return{year,title:title.trim(),authors,venue:ex.venue,volume:ex.volume,issue:ex.issue,pages:ex.pages};
}
// IEEE：[n] A. K. Jain, M. N. Murty, and P. J. Flynn, "Title," Venue, vol. x, no. y, pp. a-b, Year, doi:
function parseIEEE(work){
  let s=work.replace(/^\s*\[?\d+\]?\.?\s*/,"").trim();
  const q=s.match(/"([^"]{4,})"/);
  let title="",authorsRaw="",tail="";
  if(q){title=q[1].replace(/,$/,"").trim();authorsRaw=s.slice(0,q.index).replace(/,\s*$/,"").trim();tail=s.slice(q.index+q[0].length).replace(/^,?\s*/,"").trim();}
  else{const segs=s.split(/,\s+/);authorsRaw=segs[0];tail=segs.slice(1).join(", ");}
  const authors=normalizeAuthors(authorsRaw,"IEEE");
  const ex=extractTail(tail);
  return{year:ex.year,title,authors,venue:ex.venue,volume:ex.volume,issue:ex.issue,pages:ex.pages};
}
// Vancouver：n. Author AB, Author CD. Title. Venue. Year;vol(issue):pages.
function parseVancouver(work){
  let s=work.replace(/^\s*\d+\.?\s*/,"").trim();
  const segs=s.split(/\.\s+/).map(x=>x.trim()).filter(Boolean);
  let authorsRaw="",title="",tail="";
  if(segs.length>=3){authorsRaw=segs[0];title=segs[1];tail=segs.slice(2).join(". ");}
  else{title=s;}
  const authors=normalizeAuthors(authorsRaw.replace(/,\s*$/,""),"Vancouver");
  const ex=extractTail(tail);
  return{year:ex.year,title,authors,venue:ex.venue,volume:ex.volume,issue:ex.issue,pages:ex.pages};
}
// GB/T 7714（中文）：作者. 标题[J]. 期刊, 年, 卷(期): 页码.
function parseGB(work){
  let s=work;
  const firstDot=s.indexOf(". ");
  let authorsRaw="",rest="";
  if(firstDot>0){authorsRaw=s.slice(0,firstDot).trim();rest=s.slice(firstDot+1).trim();}
  else rest=s;
  const tj=rest.match(/^(.+?)\[[A-Z]\]\.?\s*(.*)$/);
  let title="",tail="";
  if(tj){title=tj[1].trim();tail=tj[2].trim();}
  else{const d=rest.indexOf(". ");if(d>0){title=rest.slice(0,d).trim();tail=rest.slice(d+1).trim();}else title=rest;}
  const authors=[authorsRaw].filter(Boolean);
  const ex=extractTail(tail);
  return{year:ex.year,title,authors,venue:ex.venue,volume:ex.volume,issue:ex.issue,pages:ex.pages};
}
function parseRef(text){
  const doi=extractDOI(text);
  const style=detectStyle(text);
  // 第 4 步（参照 referenceverify）：先抽 DOI；有 DOI 走精确查询，无 DOI 走标题模糊检索
  const cleaned=text.replace(/https?:\/\/\S+/gi," ").replace(/doi:?\s*\S+/gi," ").replace(/\s+/g," ").trim();
  let r;
  if(style.startsWith("IEEE"))r=parseIEEE(cleaned);
  else if(style.startsWith("Vancouver"))r=parseVancouver(cleaned);
  else if(style.startsWith("GB"))r=parseGB(cleaned);
  else r=parseProseStyle(cleaned,style);
  return{doi,year:r.year,title:r.title,authors:r.authors,volume:r.volume,issue:r.issue,pages:r.pages,venue:r.venue,style};
}
// All entry points share candidate selection and field evidence.
function standaloneResult(result){
  const record=result.record;
  return {...result,parsed:parseRef(result.original),record:record?{...record,authors:record.authors.map((display,i)=>({display,family:record.families?.[i]||splitFamily(display)}))}:null,fieldChecks:result.checks||[],issues:result.issues||(result.error?[result.error]:[])};
}
function assess(original,r,sources,sensitivity){return standaloneResult(window.CitationReportEngine.assessVerification(original,r,sources,{sensitivity}));}
async function check(original,signal){
  const sensitivity=(document.getElementById('sensitivity')||{}).value||'high';
  return standaloneResult(await window.CitationReportEngine.verifyOne(original,signal,{sensitivity}));
}
function esc(s){
  s=(s||"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'");
  return s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
}
function renderSourceRecord(result){
  if(!result.record)return `<div class="notice">${result.status==="checking"?"正在查询来源记录…":esc(result.issues?.[0]||"未找到可比对的来源记录")}</div>`;
  const rows=(result.fieldChecks||[]).slice().sort((a,b)=>(a.status==="na")-(b.status==="na")).map(field=>{const text=field.statusText||(field.status==="match"?"✓":field.status==="na"?"未核验":field.status==="review"?"需复核":"不一致");return `<tr><td>${esc(field.label)}</td><td translate="no">${esc(field.value)}</td><td><span class="field-status ${field.status}">${text}</span>${field.note?`<small class="field-note">${esc(field.note)}</small>`:""}</td></tr>`}).join("");
  return `<div class="source-record-wrap">
    <button class="toggle-record" aria-expanded="false"><span class="toggle-label">来源记录</span><span class="arrow">▸</span></button>
    <div class="source-record-body" hidden>
      <table class="source-record"><thead><tr><th>字段</th><th>来源原信息</th><th>核验结论</th></tr></thead><tbody>${rows}</tbody></table>
    </div>
  </div>`;
}
// —— 核验结论映射到中文结果体系 ——
const VERDICTS={
  checking:{label:"正在核验",sub:"查询中"},
  authentic:{label:"已验证",sub:"来源已找到"},
  notice:{label:"已找到来源",sub:"部分字段需复核"},
  unsure:{label:"暂不确定",sub:"需要复核"},
  requesterror:{label:"请求失败",sub:"请检查网络"},
  notfound:{label:"未找到来源",sub:"需要进一步核验"}
};
function verdictOf(r){
  if(r.status==="checking")return"checking";
  if(r.status==="request-error")return"requesterror";
  if(!r.record)return r.candidates?.length?"unsure":"notfound";
  if(r.status==="matched"||(r.score||0)===100)return"authentic";
  // 来源存在、置信度高 → 已找到来源但有差异；置信度偏低 → 暂不确定。
  return (r.score||0)>=70?"notice":"unsure";
}
function chipHtml(field){
  const cls={match:"ok",mismatch:"bad",review:"warn",na:"muted"}[field.status]||"muted";
  const mark=field.status==="match"?"✓":field.status==="na"?"–":"!";
  return `<span class="chip ${cls}"><i>${mark}</i>${esc(field.label)}</span>`;
}
function explanationOf(r,v){
  if(r.notice)return{title:"尚未确定对应文献",text:r.notice,bullets:[]};
  if(r.record){
    const differences=(r.fieldChecks||[]).filter(field=>field.status==="mismatch"||field.status==="review");
    return{title:differences.length?"需复核字段":"",text:"",bullets:differences.map(field=>`${field.label}：来源原信息为 ${field.value||"—"}${field.note?`（${field.note}）`:""}`)};
  }
  if(v==="requesterror")return{title:"联网核验未完成",text:(r.issues&&r.issues[0])||"核验请求失败，请检查网络或稍后重试。",bullets:[]};
  if(v==="notfound")return{title:"需要进一步核验",text:(r.issues&&r.issues[0])||"在学术数据库中未找到匹配的来源记录。",bullets:[]};
  return{title:"",text:"正在检索并核对来源字段…",bullets:[]};
}
function cardHtml(r,index){
  const v=verdictOf(r),V=VERDICTS[v],score=r.score||0;
  const rec=r.record||{};
  // 字段 chips 与下方“来源记录”表格使用同一组字段，保持一一对应
  const chips=(r.fieldChecks||[]).slice().sort((a,b)=>(a.status==="na")-(b.status==="na")).map(chipHtml).join("");
  const exp=explanationOf(r,v);
  const bullets=exp.bullets.length?`<ul class="exp-list">${exp.bullets.map(b=>`<li>${esc(b)}</li>`).join("")}</ul>`:"";
  const srcUrl=rec.url?esc(rec.url):"";
  const srcLink=srcUrl?`<a class="source-link" href="${srcUrl}" target="_blank" rel="noreferrer">查看来源记录 ↗</a>`:"";
  const candidates=(r.candidates||[]).slice(0,5).map(candidate=>{const record=candidate.record,url=window.CitationReportEngine.verificationRecordURL(record);return `<div class="notice"><b>候选：${esc(record.title)}</b><p translate="no">${esc([record.authors.join('、'),record.year,record.venue,record.doi?'DOI：'+record.doi:''].filter(Boolean).join(' · '))}</p><small>候选来源：${esc(candidate.sources.join(' / '))}</small>${/^https?:\/\//i.test(url||'')?` <a class="source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">查看候选来源 ↗</a>`:''}</div>`;}).join('');
  const detail=r.record?renderSourceRecord(r):candidates;
  return `<article class="result v-${v}">
    <div class="card-head">
      <div class="verdict-main"><span class="ref-no">[${index}]</span><span class="status-pill ${v}">${V.label}</span><span class="status-sub">${V.sub}</span></div>
      <div class="score-ring ${v}" data-p="${score}"><span class="pct">${r.notice?"—":score+"%"}</span></div>
    </div>
    <p class="citation-text">${r.originalHtml||esc(r.original)}</p>
    ${r.query?.notice?`<div class="notice">${esc(r.query.notice)}</div>`:""}
    ${chips?`<div class="field-chips">${chips}</div>`:""}
    ${(exp.title||exp.text||bullets)?`<div class="explanation ${v}">
      ${exp.title?`<p class="exp-title">${esc(exp.title)}</p>`:""}
      ${exp.text?`<p class="exp-text">${esc(exp.text)}</p>`:""}
      ${bullets}
    </div>`:""}
    ${detail}
    <div class="card-actions">
      ${srcLink}
    </div>
  </article>`;
}
function render(results){
  const report=document.getElementById("report");
  const all=results.length;
  const isAuthentic=r=>verdictOf(r)==="authentic";
  const authenticN=results.filter(isAuthentic).length;
  const reviewN=all-authenticN;
  // 当某分类为空时，自动切回“所有记录”
  if(activeTab==="matched"&&authenticN===0)activeTab="all";
  if(activeTab==="review"&&reviewN===0)activeTab="all";
  const sensLabel=state[0]&&state[0].sensitivity==="high"?"高（全字段）":"中（仅 DOI、标题、年份）";
  let html=`<div class="report-head"><div>
    <span class="section-no">01 / 核验报告</span>
    <h2>核验结果</h2>
    <p>共处理 ${all} 条，当前敏感度：<b>${sensLabel}</b>。来源核心信息存在于用户引用中则通过核验；未找到或存在缺项时请结合原文与图书馆目录复核。</p>
  </div></div>
  <p class="disclaimer">引用审查工具基于规则辅助核验，需人工核对最终结果。</p>
  <div class="tabs">
    <button class="tab ${activeTab==="review"?"active":""}" data-tab="review">需要复核<span class="count">${reviewN}</span></button>
    <button class="tab ${activeTab==="matched"?"active":""}" data-tab="matched">已验证<span class="count">${authenticN}</span></button>
    <button class="tab ${activeTab==="all"?"active":""}" data-tab="all">所有记录<span class="count">${all}</span></button>
  </div>`;
  if(fullTextDetected)html+=`<div class="notice">已从整篇论文中自动定位 References / Bibliography 小节，并提取 ${all} 条参考文献进行核验。</div>`;
  if(reviewN===0){
    html+=`<div class="notice">✓ 全部引用均包含所匹配来源的核心信息。</div>`;
  }
  html+=`<div class="results">`;
  results.forEach((r,i)=>{
    if(activeTab==="review"&&isAuthentic(r))return;
    if(activeTab==="matched"&&!isAuthentic(r))return;
    html+=cardHtml(r,i+1);
  });
  html+=`</div>`;
  report.innerHTML=html;
  report.style.display="block";
  // 环形进度通过 CSS 变量驱动（JS 设置，符合 CSP 的 style-src 'self'）
  report.querySelectorAll(".score-ring").forEach(el=>el.style.setProperty("--p",(el.dataset.p||0)+"%"));
  report.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{activeTab=b.dataset.tab;render(state);}));
  report.querySelectorAll(".toggle-record").forEach(btn=>btn.addEventListener("click",()=>{
    const body=btn.parentElement.querySelector(".source-record-body");
    const open=body.hasAttribute("hidden");
    if(open)body.removeAttribute("hidden");else body.setAttribute("hidden","");
    btn.setAttribute("aria-expanded",String(open));
    const arrow=btn.querySelector(".arrow");if(arrow)arrow.textContent=open?"▾":"▸";
  }));
}

let state=[],activeTab="review",fullTextDetected=false;
let paused=false,running=false,verificationSerial=0,verificationAbort=null,importSerial=0,verifierImportAbort=null;
function invalidateVerification(){verificationSerial++;verificationAbort?.abort();verificationAbort=null;running=false;paused=false;if(typeof runBtn!=="undefined"){runBtn.disabled=false;runBtn.firstChild.textContent="开始核验";pauseBtn.hidden=true;progressEl.classList.remove("show");}}
const refsEl=document.getElementById("refs");
const countEl=document.getElementById("count");
const runBtn=document.getElementById("run");
const pauseBtn=document.getElementById("pause");
const progressEl=document.getElementById("progress");
const progressFill=document.getElementById("progressFill");
const progressText=document.getElementById("progressText");
const progressPct=document.getElementById("progressPct");
function escapeEditorHtml(text=""){return String(text).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));}
function sanitizeRefsHtml(html=""){return window.CitationRichText.sanitize(html);}
function refsText(){return (refsEl.innerText||refsEl.textContent||"").replace(/\u00a0/g," ").trim();}
function setRefsText(text=""){refsEl.innerHTML=String(text).split(/\r?\n/).map(line=>`<div>${escapeEditorHtml(line)||"<br>"}</div>`).join("");refsEl.dispatchEvent(new Event("input",{bubbles:true}));}
function setRefsHtml(html=""){refsEl.innerHTML=sanitizeRefsHtml(html);refsEl.dispatchEvent(new Event("input",{bubbles:true}));}
function richReferenceBlocks(){
  return [...refsEl.children].map(el=>({
    text:(el.innerText||el.textContent||"").replace(/\u00a0/g," ").trim(),
    html:sanitizeRefsHtml(el.innerHTML)
  })).filter(x=>x.text.length>15);
}
function originalHtmlFor(text,blocks){
  const key=normalizeBreaks(text).replace(/\s+/g," ").trim();
  const found=blocks.find(block=>normalizeBreaks(block.text).replace(/\s+/g," ").trim()===key);
  return found?found.html:"";
}
window.CitationVerifierEditor=Object.freeze({setHtml:setRefsHtml,setText:setRefsText,getText:refsText});
function updateCount(){
  const text=refsText(),sliced=sliceArticle(text);
  const n=splitReferences(sliced.references).filter(x=>x.trim().length>15).length;
  countEl.textContent=`${n} 条待检`;
}
// 预填：优先使用从引用审查页传入的内容（localStorage 同源跨标签页共享），否则用示例
let incomingRefs="";
try{ incomingRefs=(localStorage.getItem("citationReviewerRefs")||"").trim(); }catch(e){ incomingRefs=""; }
let incomingRefsHtml="";
try{incomingRefsHtml=(localStorage.getItem("citationReviewerRefsHtml")||"").trim();}catch(e){incomingRefsHtml="";}
if(incomingRefs){ if(incomingRefsHtml)setRefsHtml(incomingRefsHtml);else setRefsText(incomingRefs); try{ localStorage.removeItem("citationReviewerRefs");localStorage.removeItem("citationReviewerRefsHtml"); }catch(e){} 
  // 从引用审查页跳转而来：自动开始核验并定位到结果区
  if(!isMacOSHost)requestAnimationFrame(()=>{ runBtn.click(); });
}
else{ refsEl.innerHTML=""; }
updateCount();
refsEl.addEventListener("input",()=>{invalidateVerification();verifierImportAbort?.abort();importSerial++;updateCount();});
window.addEventListener("pagehide",()=>{invalidateVerification();verifierImportAbort?.abort();});
window.CitationRichText.bind(refsEl);
const sensitivityEl=document.getElementById("sensitivity");
const sensHintEl=document.getElementById("sensHint");
const sensHints={
  medium:"中等敏感度：仅检查来源记录中的 DOI 是否存在、题名与年份是否正确，适合快速排查明显错误。",
  high:"高等敏感度：核查作者、题名、期刊、年份、卷、期、页码与 DOI 全部字段是否一致，适合正式投稿前的精细复核。"
};
sensitivityEl.addEventListener("change",()=>{invalidateVerification();sensHintEl.textContent=sensHints[sensitivityEl.value]||"";});
document.getElementById("btnExample").addEventListener("click",()=>{setRefsText(sample);refsEl.focus();});
document.getElementById("clearRefs").addEventListener("click",()=>{invalidateVerification();importSerial++;refsEl.innerHTML="";updateCount();refsEl.focus();});
// 导入 Word / PDF → 仅抽取参考文献列表填入文本框（sliceArticle 定位 References 小节）
const wordFileEl=document.getElementById("wordFile");
const importMsg=document.getElementById("importMsg");
const showImportMessage=(text,kind='ok',duration)=>window.CitationNotice.show(importMsg,text,{kind,duration});
document.getElementById("importWord").addEventListener("click",()=>wordFileEl.click());
async function importSelectedFile(){
  const file=wordFileEl.files?.[0];if(!file)return;
  invalidateVerification();verifierImportAbort?.abort();const serial=++importSerial,controller=new AbortController();verifierImportAbort=controller;
  const isPdf=/\.pdf$/i.test(file.name||'')||file.type==='application/pdf';
  showImportMessage('正在本地读取 '+file.name+' …','ok',0);
  try{
    const parse=()=>isPdf?CitationPdfImporter.parse(file,(page,total)=>{if(serial===importSerial)showImportMessage(`正在本地解析 PDF：${page} / ${total} 页…`,'ok',0);},{signal:controller.signal,scope:'verify-import'}):CitationReportEngine.parseDocx(file);
    const doc=window.CitationAnalysis?await window.CitationAnalysis.parseFile(file,parse,{signal:controller.signal}):await parse();
    if(serial!==importSerial)return;
    const blocks=doc.referenceBlocks||[];
    if(!blocks.length){showImportMessage('文件已读取，但未确认参考文献区域；请手动保留需要核验的条目。','warn');return;}
    setRefsHtml(blocks.map(block=>`<div>${block.html||escapeEditorHtml(block.text||'')}</div>`).join(''));
    showImportMessage(`已导入 ${file.name} 的参考文献列表（${blocks.length} 条）`);
    try{localStorage.setItem('cr_current_file',file.name);}catch(_){}
  }catch(error){if(serial===importSerial)showImportMessage('导入失败：'+error.message,'err');}
  finally{if(wordFileEl.files?.[0]===file)wordFileEl.value='';}
}
wordFileEl.addEventListener("change",importSelectedFile);
window.CitationFileDrop?.register(wordFileEl,importSelectedFile);
const scrollToProgress=()=>{ requestAnimationFrame(()=>{ progressEl.scrollIntoView({behavior:"smooth",block:"start"}); }); };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
pauseBtn.addEventListener("click",()=>{
  if(!running)return;
  paused=!paused;
  pauseBtn.textContent=paused?"继续":"暂停";
  if(paused)progressText.innerHTML=`已暂停 · 第 ${progressText.querySelector("b")?.textContent||""} 条 — 点击「继续」恢复`;
});
async function runVerification(){
  if(running){ return; }
  const inputText=refsText(),sliced=sliceArticle(inputText);
  fullTextDetected=sliced.found;
  const refs=splitReferences(sliced.references).map(x=>x.trim()).filter(x=>x.length>15);
  const richBlocks=richReferenceBlocks();
  if(!refs.length){showImportMessage("未确认参考文献区域，请先保留需要核验的文献列表。","warn");return;}
  const serial=++verificationSerial,controller=new AbortController();verificationAbort=controller;
  const current=()=>serial===verificationSerial&&!controller.signal.aborted;
  paused=false;running=true;
  runBtn.disabled=true;runBtn.firstChild.textContent="正在查找来源…";
  pauseBtn.hidden=false;pauseBtn.textContent="暂停";
  activeTab="review";
  progressEl.classList.add("show");
  progressFill.style.width="0%";progressPct.textContent="0%";progressText.textContent="正在准备核验…";
  try{
    state=refs.map(original=>({original,originalHtml:originalHtmlFor(original,richBlocks),parsed:parseRef(original),query:window.CitationReportEngine.verificationQuery(original),score:0,status:"checking",issues:[],sources:[]}));
    render(state);
    scrollToProgress();
    // 逐条发送，避免并发过多被服务器拒绝；每条之间留间隔做限速
    const total=refs.length;
    for(let i=0;i<total;i++){
      if(!current())return;
      while(paused&&current()){
        progressText.innerHTML=`已暂停 · 第 <b>${i+1}</b> / ${total} 条 — 点击「继续」恢复`;
        await sleep(250);
      }
      if(!current())return;
      const done=i;
      progressFill.style.width=`${Math.round(done/total*100)}%`;
      progressText.innerHTML=`正在核验第 <b>${i+1}</b> / ${total} 条…`;
      progressPct.textContent=`${Math.round(done/total*100)}%`;
      let result;
      try{ result=await check(refs[i],controller.signal); }catch(e){ if(!current())return;result={original:refs[i],parsed:parseRef(refs[i]),score:0,status:"request-error",issues:["核验请求失败，请检查网络或稍后重试"],sources:["Crossref","OpenAlex"],sensitivity:sensitivityEl.value||"high"}; }
      if(!current())return;state[i]=result;
      state[i].originalHtml=originalHtmlFor(refs[i],richBlocks);
      render(state);
      if(i<total-1)await sleep(500+Math.random()*600); // 随机限速 0.5s 起，降低被限流/拒绝的概率
    }
    if(!current())return;
    progressFill.style.width="100%";
    progressText.innerHTML=`已完成 <b>${total}</b> / ${total} 条核验`;
    progressPct.textContent="100%";
    render(state);
  }catch(error){
    if(current()){
      progressText.textContent="核验未能完成，请点击开始重试。";
      showImportMessage("核验未能完成："+(error.message||error),"err",0);
    }
  }finally{
    if(current()){
      runBtn.disabled=false;runBtn.firstChild.textContent="开始核验";
      pauseBtn.hidden=true;running=false;paused=false;
    }
  }
}
runBtn.addEventListener("click",runVerification);
window.CitationVerifierPage=Object.freeze({run:runVerification});
document.documentElement.dataset.citationVerifierReady="true";
