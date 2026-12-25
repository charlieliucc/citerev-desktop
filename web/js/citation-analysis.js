/* Session-only local analysis. No network requests or persistent document cache. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./consistency-engine.js'),globalThis);
  else {
    try { if(root.parent!==root&&root.parent.CitationAnalysis&&root.document?.documentElement.dataset.analysisIsolated!=='true'){root.CitationAnalysis=root.parent.CitationAnalysis;return;} } catch(_) {}
    root.CitationAnalysis=factory(root.CitationConsistency,root);
  }
})(typeof window==='object'?window:globalThis,function(engine,root){
  'use strict';
  const VERSION='20261219-citations1',cache=new Map(),imports=new Map(),active=new Map();
  const ANALYSIS_VERSION=VERSION+'-20261026-secondary-source1-figure-flow2';
  let serial=0;
  const clone=value=>typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
  const remember=(map,key,value)=>{map.delete(key);map.set(key,value);while(map.size>4)map.delete(map.keys().next().value);};
  const keyFor=(body,blocks,options)=>{
    const rules=root.CitationRuleRuntime?.current?.();
    const sourceID=options.sourceID||blocks.find(b=>b?.sourceID)?.sourceID||null;
    const view=b=>({text:typeof b==='string'?b:b.text,italics:b.italics||[],page:b.page||null,boundaryCandidates:b.boundaryCandidates||[],sourceSpans:b.sourceSpans||[],superscripts:b.superscripts||[],pdfLinks:b.pdfLinks||[],wordLinks:b.wordLinks||[],wordSourceRanges:b.wordSourceRanges||[],wordNumbering:b.wordNumbering||null,paragraphStart:b.paragraphStart===true,pdfParagraphID:b.pdfParagraphID||null,pdfContinuation:b.pdfContinuation||null,sourceLineIndex:b.sourceLineIndex??null,referenceSearchEligible:b.referenceSearchEligible!==false,citationSearchEligible:b.citationSearchEligible!==false,regionRole:b.regionRole||null,wordLayout:b.wordLayout||null,noAuthor:b.noAuthor===true,authorKind:b.authorKind||null,styleInfoAvailable:b.styleInfoAvailable,italicStyleRanges:b.italicStyleRanges||[],titleLanguage:b.titleLanguage||b.language||null,referenceType:b.referenceType||b.publicationType||null,issueNumber:b.issueNumber||null,articleNumber:b.articleNumber||null,dynamicContent:b.dynamicContent===true,archived:b.archived===true,entireWebsite:b.entireWebsite===true,sectionID:b.sectionID||null,referenceSectionID:b.referenceSectionID||null,tableCell:b.tableCell||null,tablePath:b.tablePath||null});
    // Reapplying identical choices increments a UI revision without changing the analysis.
    return JSON.stringify([ANALYSIS_VERSION,sourceID,rules?[rules.profile,{mode:rules.choice.mode,checks:rules.choice.checks,languagePolicy:rules.choice.languagePolicy}]:options.ruleVersion,body,blocks.map(view),(options.bodyBlocks||[]).map(b=>[view(b),b.referenceRegionConfirmed]),options.referenceRegionConfirmed,options.manualDecisions||[]]);
  };
  const abortError=()=>Object.assign(new Error('本地分析已取消。'),{name:'AbortError'});
  function resultFor(value,blocks){
    const result=clone(value);
    result.refs.forEach((ref,index)=>{const block=blocks[index];if(typeof block?.html==='string')ref.html=block.html;else ref.html=undefined;});
    return result;
  }
  // SubtleCrypto is unavailable on non-secure HTTP origins. Keep local import
  // usable there with the same SHA-256 identity, yielding between large chunks.
  async function localSHA256(bytes){
    const primes=[];for(let n=2;primes.length<64;n++)if(!primes.some(p=>p*p<=n&&n%p===0))primes.push(n);
    const constants=primes.map(p=>Math.floor((Math.cbrt(p)%1)*0x100000000));
    const state=new Uint32Array(primes.slice(0,8).map(p=>Math.floor((Math.sqrt(p)%1)*0x100000000)));
    const length=Math.ceil((bytes.length+9)/64)*64,padded=new Uint8Array(length),words=new Uint32Array(64);padded.set(bytes);padded[bytes.length]=0x80;
    const view=new DataView(padded.buffer);view.setUint32(length-8,Math.floor(bytes.length/0x20000000));view.setUint32(length-4,bytes.length*8>>>0);
    const rotate=(x,n)=>x>>>n|x<<32-n;
    for(let offset=0;offset<length;offset+=64){
      for(let i=0;i<16;i++)words[i]=view.getUint32(offset+i*4);
      for(let i=16;i<64;i++){const a=words[i-15],b=words[i-2];words[i]=words[i-16]+(rotate(a,7)^rotate(a,18)^a>>>3)+words[i-7]+(rotate(b,17)^rotate(b,19)^b>>>10);}
      let [a,b,c,d,e,f,g,h]=state;
      for(let i=0;i<64;i++){
        const first=(h+(rotate(e,6)^rotate(e,11)^rotate(e,25))+((e&f)^(~e&g))+constants[i]+words[i])>>>0;
        const second=((rotate(a,2)^rotate(a,13)^rotate(a,22))+((a&b)^(a&c)^(b&c)))>>>0;
        h=g;g=f;f=e;e=(d+first)>>>0;d=c;c=b;b=a;a=(first+second)>>>0;
      }
      [a,b,c,d,e,f,g,h].forEach((value,i)=>{state[i]+=value;});
      if(offset&&offset%262144===0)await new Promise(resolve=>setTimeout(resolve,0));
    }
    return Array.from(state,value=>value.toString(16).padStart(8,'0')).join('');
  }
  async function fingerprint(value){
    const bytes=typeof value==='string'?new TextEncoder().encode(value):new Uint8Array(value);
    if(!globalThis.crypto?.subtle)return localSHA256(bytes);
    const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function identify(file){return {sourceID:'sha256:'+await fingerprint(await file.arrayBuffer()),sourceFormat:/\.pdf$/i.test(file.name||'')?'pdf':/\.docx$/i.test(file.name||'')?'docx':file.type||'unknown',fileName:file.name||'',byteLength:file.size,parserVersion:VERSION};}
  function analyzeSync(body,blocks,options={}){
    const key=keyFor(body,blocks,options);
    if(cache.has(key))return resultFor(cache.get(key),blocks);
    const result=engine.analyze(body,blocks,options);remember(cache,key,result);return resultFor(result,blocks);
  }
  function cancel(scope='review'){
    const task=active.get(scope);if(!task)return;
    active.delete(scope);task.cancel();
  }
  function cancelAll(){for(const scope of [...active.keys()])cancel(scope);}
  async function task(type,payload,{scope='review',signal,onStage}={}){
    cancel(scope);
    if(signal?.aborted)throw abortError();
    const id=++serial;
    return new Promise((resolve,reject)=>{
      let worker=null,settled=false;
      const finish=(error,value)=>{
        if(settled)return;settled=true;worker?.terminate();signal?.removeEventListener('abort',abort);
        if(active.get(scope)?.id===id)active.delete(scope);
        error?reject(error):resolve(value);
      };
      const abort=()=>finish(abortError());
      active.set(scope,{id,cancel:abort});signal?.addEventListener('abort',abort,{once:true});
      const fallback=()=>setTimeout(()=>{
        if(settled)return;
        try{finish(null,type==='analyze'?engine.analyze(payload.body,payload.blocks,payload.options):window.CitationPdfImporter.documentFromLines(payload.lines,payload.pageCount,payload.pageLabels));}catch(error){finish(error);}
      },0);
      if(typeof Worker==='undefined'){fallback();return;}
      try{
        worker=new Worker(new URL('./js/analysis-worker.js?v='+ANALYSIS_VERSION,document.baseURI));
        worker.onmessage=event=>{
          if(settled||event.data.id!==id)return;
          if(event.data.stage){onStage?.(event.data.stage);return;}
          if(event.data.error)finish(new Error(event.data.error));else finish(null,event.data.result);
        };
        worker.onerror=event=>{event?.preventDefault?.();worker?.terminate();worker=null;fallback();};
        worker.postMessage({id,type,payload});
      }catch(_){worker?.terminate();worker=null;fallback();}
    });
  }
  async function analyze(body,blocks,options={},controls={}){
    const key=keyFor(body,blocks,options);
    cancel(controls.scope||'review');
    if(controls.signal?.aborted)throw abortError();
    if(cache.has(key)){controls.onStage?.('complete');return resultFor(cache.get(key),blocks);}
    controls.onStage?.('citations');
    const result=await task('analyze',{body,blocks,options},controls);
    if(controls.signal?.aborted)throw abortError();
    remember(cache,key,result);controls.onStage?.('complete');return resultFor(result,blocks);
  }
  async function parseFile(file,parse,controls={}){
    const profileKey=JSON.stringify(root.CitationRuleRuntime?.activeProfile||null);
    const identity=await identify(file),key=identity.sourceID+':'+identity.sourceFormat+':'+VERSION+':'+profileKey;
    if(controls.signal?.aborted)throw abortError();
    if(profileKey!==JSON.stringify(root.CitationRuleRuntime?.activeProfile||null))throw Object.assign(new Error('规则已改变，请重新导入文档。'),{name:'AbortError'});
    if(imports.has(key)){const doc={...clone(imports.get(key)),...identity};return root.CitationReviewSession?.applyPartition(doc)||doc;}
    const result=await parse(file,controls.signal);
    if(controls.signal?.aborted)throw abortError();
    if(profileKey!==JSON.stringify(root.CitationRuleRuntime?.activeProfile||null))throw Object.assign(new Error('规则已改变，请重新导入文档。'),{name:'AbortError'});
    const doc={...result,...identity,textFingerprint:await fingerprint(result.text||result.body||'')};
    for(const key of ['referenceBlocks','bodyBlocks'])if(Array.isArray(doc[key]))doc[key]=doc[key].map(block=>({...block,sourceID:identity.sourceID}));
    remember(imports,key,doc);const output=clone(doc);return root.CitationReviewSession?.applyPartition(output)||output;
  }
  root.addEventListener?.('cr:rule-ready',cancelAll);
  return Object.freeze({VERSION,signature:keyFor,analyze,analyzeSync,identify,fingerprint,parseFile,cancel,cancelAll,structure:(lines,pageCount,pageLabels,controls)=>task('structure',{lines,pageCount,pageLabels,profile:root.CitationRuleRuntime?.activeProfile},controls),clear(){cancelAll();cache.clear();imports.clear();}});
});
