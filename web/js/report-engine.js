(function(global){
  "use strict";
  const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function decode(s){
    return String(s||"").replace(/&(?:#(\d+)|#x([0-9a-f]+)|amp|lt|gt|quot|apos);/gi,(entity,decimal,hex)=>{
      if(decimal)return String.fromCodePoint(Number(decimal));
      if(hex)return String.fromCodePoint(parseInt(hex,16));
      return({"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'"})[entity.toLowerCase()]||entity;
    });
  }
  const norm=s=>decode(s).toLowerCase().normalize("NFKD").replace(/&/g," and ").replace(/[^\p{L}\p{N}]+/gu," ").trim();
  function block(text){return{text,rawText:text,html:esc(text),italics:[],bolds:[],page:null};}
  function pageForQuote(items,quote){
    const needle=norm(quote);if(!needle)return null;
    const found=(items||[]).find(item=>{const text=norm(item.text);return text&&(text.includes(needle)||needle.includes(text));});
    return found?.page||null;
  }
  async function localAnalysis(body,referenceTexts,richBlocks,bodyBlocks,controls={}){
    await global.CitationRuleRuntime.ready;
    const rules = global.CitationRuleRuntime.current();
    const originalBlocks=richBlocks&&richBlocks.length===referenceTexts.length?richBlocks:referenceTexts.map(block);
    const review=global.CitationReviewSession?.context(body||'',originalBlocks),blocks=review?.blocks||originalBlocks;
    const options={bodyBlocks:review?.bodyBlocks(bodyBlocks||[])||bodyBlocks||[],ruleVersion:rules.profile?.version,manualDecisions:review?.citationDecisions||[],...(controls.sourceID?{sourceID:controls.sourceID}:{})};
    const consistency = global.CitationAnalysis ? await global.CitationAnalysis.analyze(body || '',blocks,options, {scope:'report',...controls}) : global.CitationConsistency.analyze(body || '', blocks, options);
    const parsed=consistency.refs, citations=consistency.citations;
    global.CitationReview.showSystem(consistency.system);
    await rules.prepare(blocks,citations,{body:body||'',bodyBlocks:options.bodyBlocks});
    if(!rules.isCurrent()) throw new Error("检查规则已改变，请重新分析。");
    if(review&&!review.isCurrent())throw new Error('人工复核记录已变化，请重新分析。');
    const fullIssues=(body?.trim()?rules.consistencyIssues(consistency.issues,citations,parsed):[]).map(x=>{
      const descRuns=global.CitationConsistency.issueDescriptionRuns(x),source=blocks[x.referenceIndex];
      return {...x,...(descRuns.some(run=>run.italic)?{descRuns}:{}),...(source?.text===x.quote&&source.italics?.length?{quoteRuns:global.CitationConsistency.sourceTextRuns(source.text,source.italics)}:{}),page:x.referenceIndex!=null?source?.page:pageForQuote(bodyBlocks,x.quote)};
    });
    const structural=rules.structural(citations,parsed),style=rules.style(citations,parsed);
    for(const c of [...structural,...style]){const quote=c.quote||c.raw||"";fullIssues.push({...c,tag:c.tag,quote,page:pageForQuote(bodyBlocks,quote)||pageForQuote(blocks,quote),desc:decode(String(c.desc||"").replace(/<[^>]+>/g,""))});}
    const globalItalic=blocks.some(b=>(b.italics||[]).length);
    const formatIssues=[];
    const referenceResults=[],orderIndices=[];
    blocks.forEach((b,i)=>{const r=rules.lintReference(b,globalItalic,i);referenceResults.push(r);(r.issues||[]).forEach(x=>formatIssues.push({tag:x.meta||x.label||"格式问题",...(x.apaSections?{apaSections:x.apaSections}:{}),...(x.literal?{literal:true}:{}),referenceIndex:i,quote:b.text,...(b.italics?.length?{quoteRuns:global.CitationConsistency.sourceTextRuns(b.text,b.italics)}:{}),page:b.page||null,desc:x.message||String(x),...(x.confidence ? {confidence:x.confidence} : {})}));if(i&&parsed[i]&&parsed[i-1]&&rules.compare(parsed[i],parsed[i-1])<0){orderIndices.push(i);formatIssues.push({tag:"字母顺序",apaSections:rules.orderSections?.(parsed[i],parsed[i-1])||[],referenceIndex:i,quote:b.text,...(b.italics?.length?{quoteRuns:global.CitationConsistency.sourceTextRuns(b.text,b.italics)}:{}),page:b.page||null,desc:`该条目按当前规则应排在上一条之前。`});}});
    // Render/export provenance as separate runs, keeping the diagnostic text
    // used by review.issueKey unchanged. Desktop exports already preserve runs.
    for(const item of [...fullIssues,...formatIssues]){
      const source=typeof global.apaSourceText==='function'?global.apaSourceText(item):'';
      if(source)item.descRuns=[...(item.descRuns||[{text:item.desc}]),{text:' '+source,literal:true}];
    }
    if(review)for(const [kind,items] of [['full',fullIssues],['format',formatIssues]])for(const item of items){const saved=review.state(review.issueKey(item,kind,kind==='format'?rules.referenceProfile?.(blocks[item.referenceIndex],item.referenceIndex)||rules.profile:rules.profile));item.reviewStatus=saved.status;item.reviewNote=saved.note;}
    const reviewData=controls.includeReviewData?{signature:global.CitationAnalysis.signature(body||'',blocks,options),analysis:consistency,referenceResults,orderIndices,structural,style}:null;
    return{blocks,parsed,citations,fullIssues,formatIssues,system:consistency.system,usage:global.CitationConsistency.referenceUsage(consistency),reviewKey:review?.key,manualCorrections:review?.history||[],reviewOptions:rules.choice,formatSummary:rules.formatSummary?.(blocks)||null,ruleName:rules.profile.name,ruleID:rules.profile.id,ruleVersion:rules.profile.version,referenceProfiles:blocks.map((b,i)=>{const p=rules.referenceProfile?.(b,i)||rules.profile;return {name:p.name,id:p.id,version:p.version};}),...(reviewData?{reviewData}:{})};
  }
  // 分布页只需要条目与正文引用。不要调用全文/格式规则，避免把 APA 规则模块
  // 变成图表分析的隐式依赖。
  function distributionAnalysis(body,referenceTexts,richBlocks,bodyBlocks){
    const originalBlocks=richBlocks&&richBlocks.length===referenceTexts.length?richBlocks:referenceTexts.map(block),review=global.CitationReviewSession?.context(body||'',originalBlocks),blocks=review?.blocks||originalBlocks;
    const consistency=(global.CitationAnalysis?.analyzeSync||global.CitationConsistency.analyze)(body || '',blocks,{bodyBlocks:review?.bodyBlocks(bodyBlocks||[])||bodyBlocks||[],manualDecisions:review?.citationDecisions||[]});
    return{blocks,parsed:consistency.refs,citations:consistency.citations,fullIssues:[],formatIssues:[],system:consistency.system,usage:global.CitationConsistency.referenceUsage(consistency)};
  }
  async function distributionAnalysisAsync(body,referenceTexts,richBlocks,bodyBlocks,controls={}){
    const originalBlocks=richBlocks&&richBlocks.length===referenceTexts.length?richBlocks:referenceTexts.map(block),review=global.CitationReviewSession?.context(body||'',originalBlocks),blocks=review?.blocks||originalBlocks;
    const options={bodyBlocks:review?.bodyBlocks(bodyBlocks||[])||bodyBlocks||[],manualDecisions:review?.citationDecisions||[]};
    const consistency=global.CitationAnalysis?await global.CitationAnalysis.analyze(body||'',blocks,options,{scope:'distribution',...controls}):global.CitationConsistency.analyze(body||'',blocks,options);
    if(review&&!review.isCurrent())throw new Error('人工复核记录已变化，请重新分析。');
    return {blocks,parsed:consistency.refs,citations:consistency.citations,fullIssues:[],formatIssues:[],system:consistency.system,usage:global.CitationConsistency.referenceUsage(consistency)};
  }
  function distributionReferenceLabel(ref){
    const names=(ref.authors || []).map(author=>String(author.surname || '').trim()).filter(Boolean);
    const authors=names.length
      ? (ref.etal || names.length>=3 ? names[0]+' et al.' : names.join(' & '))
      : ref.title || ref.raw;
    return (ref.label?'['+ref.label+'] ':'')+authors+(ref.year?' ('+ref.year+')':'');
  }
  // Use preserved font spans, independent of the selected citation style. A
  // journal must follow an article title and lead into publication information;
  // italic book titles and volume numbers alone are not journal evidence.
  function italicJournal(block){
    const text=String(block.text||'');
    const ranges=(block.italics||[]).filter(([s,e])=>Number.isInteger(s)&&Number.isInteger(e)&&s>=0&&e>s&&e<=text.length).map(range=>range.slice(0,2)).sort((a,b)=>a[0]-b[0]);
    const merged=[];
    for(const [start,end] of ranges){
      const last=merged[merged.length-1];
      if(last&&(start<=last[1]||/^[\s,]*$/.test(text.slice(last[1],start))))last[1]=Math.max(last[1],end);
      else merged.push([start,end]);
    }
    for(const [start,end] of merged.reverse()){
      const prefix=text.slice(0,start);
      const date=prefix.match(/\b(?:18|19|20)\d{2}[a-z]?\b|\bn\.?\s*d\.?|\bin press\b/i);
      if(!date||!/[\p{L}]/u.test(prefix.slice(date.index+date[0].length))||/\bIn\s*[:：]?\s*$/i.test(prefix))continue;
      const span=text.slice(start,end);
      // APA often italicizes the journal and volume together. Cut the numeric
      // part for recognition only; retain the original text and font ranges.
      const volume=span.search(/[,\s]+(?=\d)/);
      const name=(volume<0?span:span.slice(0,volume)).replace(/\s+/g,' ').replace(/^[\s,.;]+|[\s,.;]+$/g,'');
      if(!/\p{L}/u.test(name)||/https?:|doi\b|\b(?:press|publisher|publishing|proceedings|thesis|dissertation)\b/i.test(name))continue;
      const tail=text.slice(volume<0?end:start+volume);
      const locator=/^\s*[,.;]?\s*(?:\d+(?:\s*\([^)]*\))?\s*[,.:]\s*(?:Article\s+)?(?:e?\d+|[a-z]+\d+)|\d+\s*[–—-]\s*\d+|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s*:\s*\d+)/i;
      if(locator.test(tail))return name;
    }
    return null;
  }
  function distribution(analysis){
    const citeMap=new Map();analysis.citations.forEach(c=>{const confirmed=(c.correspondence==='matched'||c.manualConfirmed)&&c.refIDs?.length===1;const ref=confirmed?analysis.parsed.find(r=>r.id===c.refIDs[0]):null;const key=ref?'confirmed:'+ref.id:'unresolved:'+c.system+':'+c.raw;const label=ref?distributionReferenceLabel(ref):'待核对：'+c.raw;const x=citeMap.get(key)||{label,count:0};x.count++;citeMap.set(key,x);});
    const years=analysis.parsed.map(p=>Number((p.year||"").match(/\d{4}/)?.[0])).filter(Boolean);
    const yearMap=new Map();years.forEach(y=>{const label=String(y);yearMap.set(label,(yearMap.get(label)||0)+1);});
    const journals=new Map();analysis.blocks.forEach(b=>{const name=italicJournal(b);if(name){const key=norm(name);const x=journals.get(key)||{label:name,count:0};x.count++;journals.set(key,x);}});
    const countItems=values=>{const map=new Map();values.filter(Boolean).forEach(label=>map.set(label,(map.get(label)||0)+1));return[...map].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));};
    const hasDoi=text=>/(?:doi\.org\/|doi:\s*)10\.\d{4,9}\//i.test(text);
    const inferType=text=>/\b(?:proceedings|conference|symposium)\b/i.test(text)?"会议论文":/\b(?:thesis|dissertation)\b|学位论文/i.test(text)?"学位论文":/https?:\/\/\S+/i.test(text)&&!hasDoi(text)&&!/\b\d+\s*\(\d+\)/.test(text)?"网页/在线资料":/\b(?:press|publisher|publishing)\b/i.test(text)&&!/\b\d+\s*\(\d+\)/.test(text)?"图书/章节":hasDoi(text)||/\b\d+\s*\(\d+\)\s*,\s*\d+/.test(text)?"期刊论文":"其他/待识别";
    const stop=new Set("about after again also among been being between can could data from have into more most other over paper papers research results such than that their these those through using were which with within study studies review based method methods analysis approach article articles journal university press https doi org".split(/\s+/));
    const keywords=text=>{const m=text.match(/\((?:19|20)\d{2}[a-z]?\)\.\s*(.+)/i),title=(m?(m[1].split(/\.\s+(?=[A-Z\u4e00-\u9fff])/)[0]||m[1]):text).replace(/https?:\/\/\S+|10\.\d{4,9}\/\S+/gi," ").toLowerCase();return[...(title.match(/[a-z][a-z-]{3,}/g)||[]),...(title.match(/[\u4e00-\u9fff]{2,6}/g)||[])].filter(word=>!stop.has(word)&&!/^[0-9]+$/.test(word));};
    const types=countItems(analysis.blocks.map(b=>inferType(b.text)));
    const coverage=[{label:"正文已引用",count:analysis.parsed.filter(ref=>analysis.citations.some(c=>c.keys?.some(k=>ref.keys?.includes(k)))).length},{label:"正文未识别引用",count:Math.max(0,analysis.parsed.length-analysis.parsed.filter(ref=>analysis.citations.some(c=>c.keys?.some(k=>ref.keys?.includes(k)))).length)}].filter(x=>x.count);
    const keywordItems=countItems(analysis.blocks.flatMap(b=>keywords(b.text)));
    return[
      {title:"文中引用按出现次数排序",subtitle:`共识别 ${citeMap.size} 个不同引用，总出现 ${[...citeMap.values()].reduce((s,x)=>s+x.count,0)} 次（同一对应文献合并计数）。`,items:[...citeMap.values()].sort((a,b)=>b.count-a.count)},
      {title:"参考文献年份分布",subtitle:years.length?`共 ${years.length} 条参考文献含有效年份，年份跨度为 ${Math.min(...years)}–${Math.max(...years)}。`:"未识别到有效年份。",items:[...yearMap].map(([label,count])=>({label,count})).sort((a,b)=>Number(a.label)-Number(b.label))},
      {title:"参考文献中期刊名字出现次数排序",subtitle:`共识别 ${journals.size} 种期刊。`,emptyMessage:"当前未适配该引文风格，无法检测期刊",items:[...journals.values()].sort((a,b)=>b.count-a.count)},
      {title:"文献类型分布",subtitle:"根据 DOI、卷期页码、出版社与网址等线索推断文献类型。",items:types},
      {title:"正文引用覆盖",subtitle:"统计参考文献是否在正文中被识别引用。",items:coverage},
      {title:"关键词分布",subtitle:"从参考文献标题与条目文本提取高频关键词，不等同于主题分类。",items:keywordItems}
    ];
  }
  const doiQueryText=text=>String(text||'').replace(/[\u00ad\u200b\u2060\ufeff]/g,'');
  function doiFromSource(source){
    // Work on a query-only copy. PDF line joins must not alter displayed source.
    const match=/\b10\s*\.\s*\d{4,9}\s*\/\s*[-._;()/:a-z0-9]+/i.exec(source);
    if(!match)return null;
    let doi=match[0].replace(/\s+/g,''),end=match.index+match[0].length;
    while(end<source.length){
      const next=/^(\s+)([-._;()/:a-z0-9]+)/i.exec(source.slice(end));if(!next)break;
      const token=next[2],content=token.replace(/[.,;:]+$/g,'');
      // A continuation needs a DOI separator and a structured suffix, rather
      // than consuming the ordinary prose or another URL after a final period.
      if(/^(?:https?:|doi:|10\.\d{4,9}\/)/i.test(token)||!(/[./:_-]$/.test(doi)||/^[./:_-]/.test(token)))break;
      if(!/[0-9]|[./:_-]./.test(content))break;
      doi+=token;end+=next[0].length;
    }
    doi=doi.replace(/[.,;:]+$/g,'');
    while(doi.endsWith(')')&&(doi.match(/\)/g)||[]).length>(doi.match(/\(/g)||[]).length)doi=doi.slice(0,-1);
    return {doi,start:match.index,end};
  }
  function extractDOI(text){return doiFromSource(doiQueryText(text))?.doi||'';}
  function referenceYears(original){
    let text=doiQueryText(original),match;
    while((match=doiFromSource(text)))text=text.slice(0,match.start)+' '+text.slice(match.end);
    text=text.replace(/\bhttps?\s*:\s*\/\s*\/\s*[^\s]+/gi,' ');
    const ref=global.CitationConsistency.parseReference(text);
    return [...new Set((ref.yearAliases||[ref.year]).map(year=>String(year).match(/^(?:1[5-9]\d{2}|20\d{2}|21\d{2})(?=[a-z]?$)/i)?.[0]).filter(Boolean))];
  }
  function publicationYearCheck(original,year){
    const years=referenceYears(original),status=years.includes(String(year))?'match':years.length?'mismatch':'review';
    return {label:'年份',value:year,written:years.join('、'),status,...(status!=='match'?{note:(years.length?`参考文献标注 ${years.join('、')}，索引记录为 ${year}。`:'未能确认参考文献中的出版年份。')+'请打开出版原文核验出版年份；网络首发年份与卷期出版年份可能不同。'}:{})};
  }
  function venueCheck(original,venue){
    const check={label:'期刊或出版者',value:venue,status:'mismatch'};
    const hay=norm(original),full=norm(venue).replace(/^the\s+/, '');
    if(full&&(' '+hay+' ').includes(' '+full+' '))return {...check,status:'match'};
    // Compare an ordered, bounded name after the article title. Prefixes are
    // evidence of a possible abbreviation, not proof of journal identity.
    const parsed=global.CitationConsistency.parseReference(original),titleEnd=parsed.fields?.title?.range?.[1]||0;
    const tail=String(original).slice(titleEnd).split(/https?:|\bdoi\s*:|\b10\.\d{4,9}\//i)[0];
    const stop=new Set(['of','the','and','in','on','for','&']);
    const words=text=>Array.from(text.matchAll(/[\p{L}\p{M}]+\.?/gu),m=>({raw:m[0],value:norm(m[0]),start:m.index,end:m.index+m[0].length})).filter(w=>!stop.has(w.value));
    const expected=words(venue),printed=words(tail);
    if(expected.length>=2&&expected.length<=16){
      for(let i=0;i+expected.length<=printed.length;i++){
        const window=printed.slice(i,i+expected.length);
        const shortened=window.some((w,j)=>w.raw.endsWith('.')&&w.value.length<expected[j].value.length);
        const aligned=window.every((w,j)=>w.value===expected[j].value||w.raw.endsWith('.')&&expected[j].value.startsWith(w.value)&&(w.value.length>=2||w.value==='j'));
        const raw=tail.slice(window[0].start,window.at(-1).end);
        if(shortened&&aligned&&!/[\d;:]/.test(raw))return {...check,status:'review',written:raw,reason:'possible-journal-abbreviation',note:'参考文献可能使用了期刊名称缩写，索引记录使用全称。此差异不一定表示期刊不一致，请对照出版原文核对。'};
      }
      const initials=expected.map(w=>w.value[0]).join('');
      const acronym=printed.find(w=>/^[A-Z]{3,12}\.?$/.test(w.raw)&&w.value===initials);
      if(acronym)return {...check,status:'review',written:acronym.raw,reason:'possible-journal-abbreviation',note:'参考文献可能使用了期刊名称缩写，索引记录使用全称。此差异不一定表示期刊不一致，请对照出版原文核对。'};
    }
    return check;
  }
  const cleanField=value=>decode(String(value||'').replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
  const titleKey=value=>cleanField(value).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const doiKey=value=>extractDOI(value).toLowerCase();
  function verificationInput(original){
    const ref=global.CitationConsistency.parseReference(original),years=referenceYears(original);
    const title=ref.title||String(original).replace(/https?:\/\/\S+|\bdoi\s*:\s*\S+/gi,'').replace(/[.。\s]+$/,'').trim();
    const authors=ref.title&&ref.authorReliable?ref.authors:[];
    let tail=ref.fields?.title?String(original).slice(ref.fields.title.range[1]):'';
    tail=tail.split(/https?:|\bdoi\s*:|\b10\.\d{4,9}\//i)[0].replace(/^\s*\[[A-Z](?:\/OL)?\]\s*/i,'');
    const explicitVolume=tail.match(/\bvol(?:ume)?\.?\s*([\dA-Za-z]+)/i),explicitIssue=tail.match(/\b(?:no|nr|issue)\.?\s*([\dA-Za-z]+)/i);
    const paired=tail.match(/\b(\d+)\s*\(\s*([\dA-Za-z]+)\s*\)|\b(\d+)\s*,\s*(?:no|nr|issue)\.?\s*([\dA-Za-z]+)/i);
    const publication=tail.match(/\b(\d+)\s*(?:\(\s*[\dA-Za-z]+\s*\))?\s*[:,]\s*(?:Article\s+)?([A-Za-z]?\d+(?:\s*[-–—]\s*[A-Za-z]?\d+)?)/i);
    const page=tail.match(/\bpp?\.?\s*([A-Za-z]?\d+(?:\s*[-–—]\s*[A-Za-z]?\d+)?)/i)||tail.match(/\b([A-Za-z]?\d+\s*[-–—]\s*[A-Za-z]?\d+)\b/);
    const volume=explicitVolume?.[1]||paired?.[1]||paired?.[3]||(publication&&!years.includes(publication[1])?publication[1]:'');
    const issue=explicitIssue?.[1]||paired?.[2]||paired?.[4]||'';
    const pages=page?.[1]||publication?.[2]||'';
    const venue=tail.split(/\b(?:vol(?:ume)?|no|nr|issue|pp?)\.?\s*\d|\b\d+[\s(:,;]|https?:|\bdoi\b/i)[0].replace(/^[\s.,;:]+|[\s.,;:]+$/g,'');
    return {title,authors,years,doi:extractDOI(original),venue,volume,issue,pages,reference:ref};
  }
  function verificationQuery(original){
    const input=verificationInput(original);if(input.doi)return {kind:'doi',value:input.doi};
    const title=input.title;
    return {kind:title?'title':'reference',value:title||original,notice:title?'未识别到 DOI，本次按文献标题检索，匹配结果可能有误。可使用“网络搜索”或“学术搜索”进一步核对。':'未识别到 DOI，且未能可靠提取标题，本次按条目文本检索，匹配结果可能有误。可使用“网络搜索”或“学术搜索”进一步核对。'};
  }
  function cross(x){return{title:cleanField(x.title?.[0]),authors:(x.author||[]).map(a=>cleanField([a.given,a.family].filter(Boolean).join(' '))),families:(x.author||[]).map(a=>cleanField(a.family)),year:String(x.issued?.['date-parts']?.[0]?.[0]||x.published?.['date-parts']?.[0]?.[0]||''),venue:cleanField(x['container-title']?.[0]||x.publisher),volume:x.volume||'',issue:x.issue||'',pages:x.page||'',doi:x.DOI||'',url:x.URL||'',source:'Crossref'};}
  function open(x){return{title:cleanField(x.title),authors:(x.authorships||[]).map(a=>cleanField(a.author?.display_name)),families:(x.authorships||[]).map(a=>global.CitationConsistency.authorsFrom(a.author?.display_name||'',false)[0]?.surname||cleanField(a.author?.display_name).split(' ').at(-1)),year:String(x.publication_year||''),venue:cleanField(x.primary_location?.source?.display_name),volume:x.biblio?.volume||'',issue:x.biblio?.issue||'',pages:x.biblio?.pages||[x.biblio?.first_page,x.biblio?.last_page].filter(Boolean).join('-'),doi:String(x.doi||'').replace(/^https:\/\/doi\.org\//i,''),url:x.doi||x.id||'',source:'OpenAlex'};}
  function verificationRecordURL(record){const doi=extractDOI(record.doi);return doi?'https://doi.org/'+doi:/^https?:\/\//i.test(record.url||'')?record.url:'';}
  function normalizedRecord(record){
    return {...record,title:cleanField(record.title),authors:(record.authors||[]).map(a=>typeof a==='string'?a:a.display||a.family||''),families:record.families||(record.authors||[]).map(a=>typeof a==='object'?a.family:global.CitationConsistency.authorsFrom(a,false)[0]?.surname||a.split(' ').at(-1)),year:String(record.year||''),venue:cleanField(record.venue),volume:String(record.volume||''),issue:String(record.issue||''),pages:String(record.pages||''),doi:record.doi||''};
  }
  // Ordered title evidence: character bigrams plus a token subsequence. Word
  // bags alone cannot distinguish reordered or short, overlapping titles.
  function titleSimilarity(a,b){
    a=titleKey(a);b=titleKey(b);if(!a||!b)return 0;if(a===b)return 1;
    const grams=s=>{const map=new Map();for(let i=0;i<s.length-1;i++){const k=s.slice(i,i+2);map.set(k,(map.get(k)||0)+1);}return map;};
    const A=grams(a.slice(0,4000)),B=grams(b.slice(0,4000));let overlap=0;for(const [g,n]of A)overlap+=Math.min(n,B.get(g)||0);
    const chars=2*overlap/Math.max(1,[...A.values()].reduce((s,n)=>s+n,0)+[...B.values()].reduce((s,n)=>s+n,0));
    const left=a.split(' ').slice(0,300),right=b.split(' ').slice(0,300),row=new Uint16Array(right.length+1);
    for(const word of left){let diagonal=0;for(let j=1;j<=right.length;j++){const previous=row[j];row[j]=word===right[j-1]?diagonal+1:Math.max(row[j],row[j-1]);diagonal=previous;}}
    return .55*chars+.45*(2*row[right.length]/(left.length+right.length));
  }
  function candidateEvidence(input,record){
    const title=titleSimilarity(input.title,record.title),families=record.families.map(titleKey),author=input.authors.some(a=>families.includes(titleKey(a.surname))),year=input.years.includes(record.year);
    const informative=titleKey(input.title).split(' ').filter(w=>w.length>2&&!/^(?:the|and|for|with|from|this|that|into)$/.test(w)).length>=3||/[\p{Script=Han}]{6}/u.test(titleKey(input.title));
    const eligible=(title>=.9&&(author||year)&&informative)||(title>=.78&&author&&year);
    return {title,author,year,eligible,score:title*.86+Number(author)*.08+Number(year)*.06};
  }
  function selectVerificationCandidates(original,records){
    const input=verificationInput(original),groups=new Map();
    for(const raw of records){
      const record=normalizedRecord(raw),doi=doiKey(record.doi);
      const key=doi?'doi:'+doi:'metadata:'+JSON.stringify([titleKey(record.title),record.year,record.families.map(titleKey)]);
      const group=groups.get(key)||{records:[],sources:[]};group.records.push(record);if(record.source&&!group.sources.includes(record.source))group.sources.push(record.source);groups.set(key,group);
    }
    // A source may omit the DOI supplied by the other source. Merge only an
    // exact title/year/ordered-family signature into one unique DOI group.
    const signature=r=>r.title&&r.year&&r.families.length&&r.families.every(Boolean)?JSON.stringify([titleKey(r.title),r.year,r.families.map(titleKey)]):null;
    for(const [key,group]of groups){
      if(!key.startsWith('metadata:'))continue;
      const sig=signature(group.records[0]);if(!sig)continue;
      const matches=[...groups].filter(([k,g])=>k.startsWith('doi:')&&g.records.some(r=>signature(r)===sig));
      if(matches.length!==1)continue;
      const destination=matches[0][1];destination.records.push(...group.records);destination.sources=[...new Set([...destination.sources,...group.sources])];groups.delete(key);
    }
    const candidates=Array.from(groups.values(),group=>{
      const variants=group.records.map(record=>({record,evidence:candidateEvidence(input,record)})).sort((a,b)=>b.evidence.score-a.evidence.score);
      return {...variants[0],sources:group.sources,variants:group.records};
    }).sort((a,b)=>b.evidence.score-a.evidence.score||titleKey(a.record.title).localeCompare(titleKey(b.record.title))||doiKey(a.record.doi).localeCompare(doiKey(b.record.doi)));
    if(input.doi){const exact=candidates.filter(c=>doiKey(c.record.doi)===doiKey(input.doi));if(exact.length===1)return {status:'confirmed',method:'doi',candidate:exact[0],candidates};}
    else {
      const eligible=candidates.filter(c=>c.evidence.eligible),best=eligible[0];
      const rival=best&&candidates.find(c=>c!==best&&c.evidence.title>=.78&&best.evidence.score-c.evidence.score<.06);
      if(best&&!rival)return {status:'confirmed',method:'title-author-year',candidate:best,candidates};
      if(best&&rival)return {status:'uncertain',reason:'ambiguous-candidates',candidates};
    }
    return {status:'uncertain',reason:input.doi?'doi-not-confirmed':'insufficient-identity-evidence',candidates};
  }
  function assessVerification(original,raw,sources=[],options={}){
    const r=normalizedRecord(raw),input=verificationInput(original),checks=[],high=options.sensitivity!=='medium';
    const add=(label,written,value,status,note,core=false)=>checks.push({label,written:written||'',value:value||'',status,note,core,score:status==='match'?1:status==='review'?0.5:0});
    const compare=(label,written,value,core=false)=>{
      if(!written)return add(label,'',value,'na',label==='DOI'&&value?'参考文献未提供 DOI；此 DOI 为检索发现的补充信息，尚未与原文核验。':'参考文献未提供或当前格式无法可靠解析此字段，无法核验。',core);
      if(!value)return add(label,written,'','na','索引记录未提供此字段，无法核验。',core);
      add(label,written,value,titleKey(written)===titleKey(value)?'match':'mismatch',undefined,core);
    };
    const similarity=titleSimilarity(input.title,r.title);
    if(!r.title)add('题名',input.title,'','na','索引记录未提供题名，无法核验。',true);
    else add('题名',input.title,r.title,similarity===1?'match':similarity>=.85?'review':'mismatch',similarity===1?undefined:'来源题名与参考文献题名存在差异，请对照出版原文核对。',true);
    if(!input.authors.length||!r.families.length)compare('作者',input.authors.map(a=>a.surname).join('、'),r.authors.join('、'));
    else {
      const printed=input.authors.map(a=>titleKey(a.surname)),indexed=r.families.map(titleKey);
      const namesOK=input.reference.etal?printed.every((a,i)=>a===indexed[i]):printed.length===indexed.length&&printed.every((a,i)=>a===indexed[i]);
      const initials=r.authors.map((name,i)=>{const given=name.includes(',')?name.split(',').slice(1).join(' '):titleKey(name).endsWith(indexed[i])?name.slice(0,name.length-r.families[i].length):titleKey(name).startsWith(indexed[i]+' ')?name.slice(r.families[i].length):'';return titleKey(given)[0]||'';});
      const initialMismatch=input.authors.some((a,i)=>a.initial&&initials[i]&&titleKey(a.initial)!==initials[i]);
      const unknownInitial=input.authors.some((a,i)=>a.initial&&!initials[i]);
      const authorsOK=namesOK&&!initialMismatch;
      add('作者',input.reference.head,r.authors.join('、'),!authorsOK?'mismatch':unknownInitial?'review':'match',!authorsOK?'作者名单、顺序或首字母存在差异，请对照出版原文核对。':unknownInitial?'索引作者信息缺少名字或首字母，尚无法核验完整姓名，请对照出版原文核对。':undefined);
    }
    if(!input.years.length||!r.year)compare('年份',input.years.join('、'),r.year,true);
    else {const year=publicationYearCheck(original,r.year);checks.push({...year,core:true,score:year.status==='match'?1:0});}
    if(input.venue&&r.venue){const venue=venueCheck(original,r.venue);checks.push({...venue,written:venue.written||input.venue,core:false,score:venue.status==='match'?1:venue.status==='review'?0.5:0});}
    else compare('期刊或出版者',input.venue,r.venue);
    compare('卷',input.volume,r.volume);compare('期',input.issue,r.issue);
    const pageKey=value=>String(value).replace(/[–—]/g,'-').replace(/\s+/g,'');
    if(input.pages&&r.pages)add('页码或文章号',input.pages,r.pages,pageKey(input.pages)===pageKey(r.pages)?'match':'mismatch');else compare('页码或文章号',input.pages,r.pages);
    if(input.doi&&r.doi)add('DOI',input.doi,r.doi,doiKey(input.doi)===doiKey(r.doi)?'match':'mismatch',undefined,true);else compare('DOI',input.doi,r.doi,true);
    for(const field of checks)if(!high&&!field.core&&field.status!=='na'){field.status='na';field.note='当前为中等敏感度，此字段未核验。';field.score=0;}
    for(const field of checks)if(field.status==='na')field.statusText=field.note?.startsWith('当前为')?'未核验':field.label==='DOI'&&!field.written&&field.value?'检索发现／未核验':'未提供／无法核验';
    const scored=checks.filter(c=>c.status!=='na'),issues=checks.filter(c=>['mismatch','review'].includes(c.status)).map(c=>c.note||c.label+'与来源记录存在差异，请核对。');
    return {original,record:r,checks,issues,status:issues.length?'review':'matched',score:scored.length?Math.round(scored.reduce((sum,c)=>sum+c.score,0)/scored.length*100):0,sources,sensitivity:high?'high':'medium'};
  }
  async function verifyOne(original,signal,options={}){
    const lookup=verificationQuery(original),doi=lookup.kind==='doi'?lookup.value:'',completedSources=[],failures=[];let records=[];
    const checkAbort=()=>{if(signal?.aborted)throw Object.assign(new Error('核验已取消。'),{name:'AbortError'});};
    async function query(source,url,convert){
      checkAbort();
      try{
        const response=await fetch(url,{signal:AbortSignal.any([signal||new AbortController().signal,AbortSignal.timeout(15000)])});checkAbort();
        if(response.status===404){completedSources.push(source);return;}
        if(!response.ok){failures.push({source,kind:'http',status:response.status});return;}
        const json=await response.json();checkAbort();
        const rows=source==='Crossref'?(Array.isArray(json.message?.items)?json.message.items:[json.message]):json.results||[];
        records.push(...rows.filter(Boolean).map(convert));completedSources.push(source);
      }catch(error){checkAbort();failures.push({source,kind:error.name==='TimeoutError'?'timeout':global.navigator?.onLine===false?'offline':'network'});}
    }
    await query('Crossref',doi?`https://api.crossref.org/works/${encodeURIComponent(doi)}`:`https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(lookup.value)}&rows=5`,cross);
    if(!doi||!records.some(r=>doiKey(r.doi)===doiKey(doi)))await query('OpenAlex',`https://api.openalex.org/works?${doi?'filter=doi:'+encodeURIComponent(doi):'search='+encodeURIComponent(lookup.value)}&per-page=5`,open);
    checkAbort();
    if(records.length){
      const selection=selectVerificationCandidates(original,records);
      if(selection.status==='confirmed')return {...assessVerification(original,selection.candidate.record,selection.candidate.sources,options),selection,query:lookup,requestFailures:failures};
      const notice='尚未确定对应文献。'+(selection.reason==='ambiguous-candidates'?'存在多个相近候选，请结合作者、年份和出版原文核对。':'当前候选不足以确认文献身份，请补充作者、年份或 DOI，或打开来源记录核对。');
      return {original,status:'review',record:null,checks:[],score:0,notice,issues:[notice],selection,candidates:selection.candidates,sources:completedSources,query:lookup,requestFailures:failures,sensitivity:options.sensitivity||'high'};
    }
    if(!completedSources.length){const failureKind=failures.some(f=>f.kind==='offline')?'offline':failures.some(f=>f.kind==='timeout')?'timeout':'request-error';return{original,status:'request-error',query:lookup,failureKind,score:0,checks:[],sources:[],requestFailures:failures,error:'核验请求失败：'+({offline:'当前处于离线状态',timeout:'公开索引请求超时','request-error':'无法连接公开索引，请稍后重试'}[failureKind])};}
    return {original,status:'unmatched',query:lookup,score:0,checks:[],sources:completedSources,requestFailures:failures,error:'未在当前公开索引中找到可信记录；这不等于文献不存在'};
  }
  async function verifyAll(refs,onProgress,signal){
    const out=[];
    for(let i=0;i<refs.length;i++){
      if(signal?.aborted)throw new Error('报告已取消。');onProgress?.(i,refs.length);
      try{out.push(await verifyOne(refs[i],signal));}catch(error){if(signal?.aborted)throw new Error('报告已取消。');throw error;}
      if(signal?.aborted)throw new Error('报告已取消。');
    }
    onProgress?.(refs.length,refs.length);return out;
  }
  async function parseDocx(file){
    return global.CitationDocxImporter.structure(await global.CitationDocxImporter.parse(file));
  }
  global.CitationReportEngine=Object.freeze({localAnalysis,distributionAnalysis,distributionAnalysisAsync,distribution,extractDOI,referenceYears,publicationYearCheck,venueCheck,verificationInput,verificationRecordURL,titleSimilarity,selectVerificationCandidates,assessVerification,verificationQuery,verifyOne,verifyAll,parseDocx});
})(window);
