/* Local review decisions. Original text/files are never changed by a decision. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(globalThis);
  else root.CitationReviewSession=factory(root);
})(typeof window==='object'?window:globalThis,function(root){
  'use strict';
  const PREFIX='cr_review_v1:',memory=new Map(),saveResults=new Map();
  let projectScope=null;
  function scope(){if(projectScope!==null)return projectScope;try{if(root.parent&&root.parent!==root&&root.parent.CitationReviewSession)return root.parent.CitationReviewSession.scope;}catch(_){}return '';}
  const storageKey=key=>scope()?scope()+':'+key:key;
  let persistent=null;
  function persists(){if(persistent!==null)return persistent;try{if(root.parent&&root.parent!==root&&root.parent.CitationReviewSession)return root.parent.CitationReviewSession.persistent;}catch(_){}return root.location?.protocol!=='citerev:';}
  const copy=x=>JSON.parse(JSON.stringify(x));
  // Synchronous SHA-256 keeps identical document/issue keys in every feature.
  function digest(value){
    const bytes=new TextEncoder().encode(value),primes=[];
    for(let n=2;primes.length<64;n++)if(!primes.some(p=>p*p<=n&&n%p===0))primes.push(n);
    const k=primes.map(p=>Math.floor((Math.cbrt(p)%1)*0x100000000)),h=new Uint32Array(primes.slice(0,8).map(p=>Math.floor((Math.sqrt(p)%1)*0x100000000)));
    const data=new Uint8Array(Math.ceil((bytes.length+9)/64)*64),w=new Uint32Array(64);data.set(bytes);data[bytes.length]=128;
    const view=new DataView(data.buffer);view.setUint32(data.length-8,Math.floor(bytes.length/0x20000000));view.setUint32(data.length-4,bytes.length*8>>>0);
    const ro=(x,n)=>x>>>n|x<<32-n;
    for(let off=0;off<data.length;off+=64){
      for(let i=0;i<16;i++)w[i]=view.getUint32(off+i*4);
      for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=w[i-16]+(ro(a,7)^ro(a,18)^a>>>3)+w[i-7]+(ro(b,17)^ro(b,19)^b>>>10);}
      let [a,b,c,d,e,f,g,j]=h;
      for(let i=0;i<64;i++){const t=(j+(ro(e,6)^ro(e,11)^ro(e,25))+((e&f)^(~e&g))+k[i]+w[i])>>>0,u=((ro(a,2)^ro(a,13)^ro(a,22))+((a&b)^(a&c)^(b&c)))>>>0;j=g;g=f;f=e;e=(d+t)>>>0;d=c;c=b;b=a;a=(t+u)>>>0;}
      [a,b,c,d,e,f,g,j].forEach((x,i)=>{h[i]+=x;});
    }
    return Array.from(h,x=>x.toString(16).padStart(8,'0')).join('');
  }
  const text=b=>typeof b==='string'?b:String(b?.text||'');
  const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function styledHTML(block){
    const s=block.text,points=new Set([0,s.length]);
    for(const key of ['italics','bolds','underlines','superscripts','subscripts','italicStyleRanges'])for(const [a,b] of block[key]||[]){points.add(a);points.add(b);}
    const sorted=[...points].filter(x=>x>=0&&x<=s.length).sort((a,b)=>a-b);
    return sorted.slice(1).map((end,i)=>{
      const start=sorted[i];let html=escape(s.slice(start,end));
      for(const [key,tag] of [['italics','em'],['bolds','strong'],['underlines','u'],['superscripts','sup'],['subscripts','sub']])if((block[key]||[]).some(([a,b])=>a<=start&&b>=end))html='<'+tag+'>'+html+'</'+tag+'>';
      const state=block.italicStyleRanges?.find(([a,b])=>a<=start&&b>=end)?.[2];
      if(state==='roman'||state==='unknown')html='<span data-cr-italic="'+state+'">'+html+'</span>';
      return html;
    }).join('');
  }
  function sliceBlock(block,start,end){
    const next={...block,text:block.text.slice(start,end),rawText:block.text.slice(start,end),boundaryCandidates:[],referenceBoundary:true};
    for(const key of ['italics','bolds','underlines','superscripts','subscripts','italicStyleRanges'])if(block[key])next[key]=block[key].flatMap(([a,b,...rest])=>Math.min(b,end)>Math.max(a,start)?[[Math.max(a,start)-start,Math.min(b,end)-start,...rest]]:[]);
    for(const key of ['sourceSpans','wordSourceRanges','pdfLinks','wordLinks','formatRuns','bookmarks'])if(block[key])next[key]=block[key].flatMap(span=>{
      const a=Math.max(span.start,start),b=Math.min(span.end,end);if(b<=a&&!(key==='bookmarks'&&span.start>=start&&span.start<end&&span.start===span.end))return [];
      const out={...span,start:a-start,end:b-start};
      if(key==='sourceSpans'&&span.end>span.start&&Number.isFinite(span.width)){out.x=span.x+span.width*(a-span.start)/(span.end-span.start);out.width=span.width*(b-a)/(span.end-span.start);}
      if(key==='wordSourceRanges'){
        out.sourceStart=span.sourceStart+a-span.start;out.sourceEnd=span.sourceEnd-(span.end-b);
        for(const prefix of ['raw','display']){out[prefix+'Start']=span[prefix+'Start']==null?null:span[prefix+'Start']+a-span.start;out[prefix+'End']=span[prefix+'End']==null?null:span[prefix+'End']-(span.end-b);}
      }
      return [out];
    });
    const pages=[...new Set((next.sourceSpans||[]).map(s=>s.page))];if(pages.length){next.pages=pages;next.page=pages[0];next.pageEnd=pages.at(-1);}
    if(start>0)next.wordNumbering=null;
    next.html=styledHTML(next);return next;
  }
  function mergeBlocks(a,b){
    const gap='\n',base=a.text.length+gap.length,next={...a,text:a.text+gap+b.text,referenceBoundary:true,boundaryCandidates:[]};next.rawText=next.text;
    for(const key of ['italics','bolds','underlines','superscripts','subscripts','italicStyleRanges'])if(a[key]||b[key])next[key]=[...(a[key]||[]),...(key==='italicStyleRanges'?[[a.text.length,base,'unknown']]:[]),...(b[key]||[]).map(([s,e,...rest])=>[s+base,e+base,...rest])];
    for(const key of ['sourceSpans','wordSourceRanges','pdfLinks','wordLinks','formatRuns','bookmarks'])if(a[key]||b[key])next[key]=[...(a[key]||[]),...(b[key]||[]).map(s=>({...s,start:s.start+base,end:s.end+base}))];
    if(a.sourceParagraphs||b.sourceParagraphs)next.sourceParagraphs=[...(a.sourceParagraphs||[]),...(b.sourceParagraphs||[])];
    next.pages=[...new Set([...(a.pages||[a.page]),...(b.pages||[b.page])].filter(Boolean))];next.pageEnd=b.pageEnd||b.page||a.pageEnd;next.html=styledHTML(next);return next;
  }
  function read(key){
    try{const parent=root.parent?.CitationReviewSession;if(root.parent!==root&&parent&&parent.scope===scope())return parent.readRecord(key);}catch(_){}
    key=storageKey(key);
    try{const value=persists()?root.localStorage?.getItem(PREFIX+key):null;if(value){const record=JSON.parse(value);if(record?.version===1&&record.states&&Array.isArray(record.history))return copy(memory.get(key)?.revision>record.revision?memory.get(key):record);}}catch(_){}
    return copy(memory.get(key)||{version:1,states:{},history:[],revision:0});
  }
  function write(key,record){
    try{const parent=root.parent?.CitationReviewSession;if(root.parent!==root&&parent&&parent.scope===scope()){const saved=parent.writeRecord(key,record);saveResults.set(key,saved);root.dispatchEvent?.(new root.CustomEvent('cr:review-session-change',{detail:{key,saved}}));return saved;}}catch(_){}
    const scopedKey=storageKey(key);
    record.revision++;memory.set(scopedKey,copy(record));let saved=!persists();
    try{if(persists()&&root.localStorage){root.localStorage.setItem(PREFIX+scopedKey,JSON.stringify(record));saved=true;}}catch(_){}
    saveResults.set(key,saved);
    root.dispatchEvent?.(new root.CustomEvent('cr:review-session-change',{detail:{key,saved}}));return saved;
  }
  function context(body,originalBlocks){
    body=String(body||'').replace(/\r\n/g,'\n');
    const key=digest(JSON.stringify([body,originalBlocks.map(text)]));let record=read(key);
    const initialRevision=record.revision,initialScope=scope();
    let blocks=originalBlocks.map((b,i)=>({...typeof b==='string'?{text:b}:b,reviewReferenceKey:'r:'+i+':'+digest(text(b))}));
    const decisions=new Map();
    for(const op of record.history){
      if(op.kind==='citation'){decisions.set(op.anchor,op);continue;}
      const index=blocks.findIndex(b=>b.reviewReferenceKey===op.key);if(index<0)continue;
      if(op.kind==='split'&&Number.isInteger(op.offset)&&op.offset>0&&op.offset<blocks[index].text.length){
        const b=blocks[index],left=sliceBlock(b,0,op.offset),right=sliceBlock(b,op.offset,b.text.length);left.reviewReferenceKey=b.reviewReferenceKey+':a'+op.offset;right.reviewReferenceKey=b.reviewReferenceKey+':b'+op.offset;blocks.splice(index,1,left,right);
      }else if(op.kind==='merge'&&blocks[index+1]?.reviewReferenceKey===op.next){const b=mergeBlocks(blocks[index],blocks[index+1]);b.reviewReferenceKey=op.key+'+'+op.next;blocks.splice(index,2,b);}
      else if(op.kind==='boundary')blocks[index]={...blocks[index],boundaryCandidates:[],manualBoundary:true};
    }
    const citationDecisions=[...decisions.values()].map(op=>({...op,referenceIndex:blocks.findIndex(b=>b.reviewReferenceKey===op.referenceKey)})).filter(op=>op.action==='exclude'||op.referenceIndex>=0);
    const ruleScope=profile=>[profile?.id||'apa7',profile?.version||''].join(':');
    const issueKey=(issue,kind='full',profile)=>{
      const ref=issue.referenceIndex==null?null:blocks[issue.referenceIndex]?.reviewReferenceKey;
      const label=issue.meta||issue.label||issue.tag||'格式问题';
      return digest(JSON.stringify(kind==='format'?['format',ruleScope(profile),ref,label,issue.confidence||'',label==='字母顺序'?'':issue.message||issue.desc||'']:['full',issue.check||'',label,issue.quote||issue.raw||'',issue.start??null,issue.end??null,ref,issue.confidence||'',issue.check?'':ruleScope(profile)]));
    };
    const state=id=>record.states[id]||{status:'open',note:''};
    function setStates(entries,status,note){const current=read(key);for(const item of entries){const old=current.states[item.id]||{};current.states[item.id]={...old,...item,status:status??old.status??'open',note:note??old.note??'',updatedAt:new Date().toISOString()};}record=current;return write(key,current);}
    function commit(op){const current=read(key);current.history.push(op);return write(key,current);}
    return {key,blocks,citationDecisions,revision:record.revision,history:record.history,state,issueKey,setStates,saved:saveResults.get(key),isCurrent:()=>scope()===initialScope&&read(key).revision===initialRevision,
      changeStatus(entries,status){
        const before=read(key),previous=[...new Set(entries.map(entry=>entry.id))].map(id=>({id,status:before.states[id]?.status||'open'}));
        const saved=setStates(entries,status);let undone=false;
        return {saved,undo(){
          const current=read(key);
          if(undone||scope()!==initialScope||previous.some(entry=>current.states[entry.id]?.status!==status))return null;
          undone=true;
          // Restore only statuses: notes edited after this action must survive undo.
          for(const entry of previous)current.states[entry.id]={...current.states[entry.id],status:entry.status,updatedAt:new Date().toISOString()};
          record=current;return write(key,current);
        }};
      },
      bodyBlocks(items){const anchors=new Map();blocks.forEach((b,i)=>{for(const mark of b.bookmarks||[])if(mark.name){const ids=anchors.get(mark.name)||[];if(!ids.includes(i))ids.push(i);anchors.set(mark.name,ids);}});return items.map(b=>b.wordLinks?{...b,wordLinks:b.wordLinks.map(link=>link.anchor?{...link,referenceIndexes:anchors.get(link.anchor)||[]}:link)}:b);},
      storedStates:()=>Object.entries(read(key).states).map(([id,value])=>({id,...value})),
      decide(citation,referenceKey){const anchor=JSON.stringify([citation.start,citation.end,citation.raw,citation.memberIndex??null]);return commit({kind:'citation',anchor,start:citation.start,end:citation.end,raw:citation.raw,memberIndex:citation.memberIndex??null,action:referenceKey?'match':'exclude',referenceKey});},
      resetCitation(decision){return commit({...decision,kind:'citation',action:'reset',referenceKey:null});},
      split(index,offset){const b=blocks[index];if(!b||!Number.isInteger(offset)||!b.text.slice(0,offset).trim()||!b.text.slice(offset).trim()||/[\uD800-\uDBFF]/.test(b.text[offset-1])&&/[\uDC00-\uDFFF]/.test(b.text[offset]))throw new Error('请在两个非空条目之间放置光标。');return commit({kind:'split',key:b.reviewReferenceKey,offset});},
      merge(index){if(!blocks[index+1])throw new Error('没有下一条可合并的文献。');return commit({kind:'merge',key:blocks[index].reviewReferenceKey,next:blocks[index+1].reviewReferenceKey});},
      confirmBoundary(index){return commit({kind:'boundary',key:blocks[index].reviewReferenceKey});},
      undo(scope){const current=read(key),index=scope?current.history.findLastIndex(op=>scope==='citation'?op.kind==='citation':['split','merge','boundary'].includes(op.kind)):current.history.length-1;if(index>=0)current.history.splice(index,1);return write(key,current);}
    };
  }
  function partitionContext(document){
    const rows=document.partitionLines||document.unpartitionedLines;if(!rows?.length)return null;
    const key=digest(JSON.stringify(['partition',document.partitionFormat||'pdf',rows.map(text)]));
    const history=read(key).history,last=history.at(-1);
    return {key,rows,history,bounds:last?.kind==='region'?last.bounds:null,
      set(start,end,index=0){
        if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>rows.length||start>=end)throw new Error('请选择有效的参考文献起点和终点。');
        const record=read(key),previous=record.history.at(-1)?.bounds?.referenceRegions||document.sectionBounds?.referenceRegions||[];
        const regions=previous.map(region=>{const next={...region};delete next.structure;delete next.referenceRegions;return next;});
        if(!Number.isInteger(index)||index<0||index>Math.max(0,regions.length-1))throw new Error('请选择现有参考文献区域。');
        if(regions.some((r,i)=>i!==index&&start<r.referenceEnd&&end>r.referenceStart))throw new Error('所选范围与其他参考文献区域重叠，请分别调整。');
        regions[index]={headingIndex:start,referenceStart:start,referenceEnd:end,appendixIndex:end};regions.sort((a,b)=>a.referenceStart-b.referenceStart);
        record.history.push({kind:'region',bounds:{...regions[0],referenceRegions:regions}});return write(key,record);
      },
      undo(){const record=read(key);record.history.pop();return write(key,record);}
    };
  }
  function applyPartition(document){
    const context=partitionContext(document);if(!context||!context.bounds&&!document.sectionBounds?.manual)return document;
    const rebuilt=document.partitionFormat==='word'
      ?root.CitationDocxImporter.structure({paragraphs:document.partitionParagraphs,nativeOutline:document.nativeOutline,hasPageInfo:document.hasPageInfo,footnoteCount:document.footnoteCount},context.bounds)
      :root.CitationPdfImporter.documentFromLines(context.rows,document.pageCount,document.pageLabels,context.bounds);
    const result={...document,...rebuilt,bodyText:rebuilt.body,referencesText:rebuilt.references};
    if(rebuilt.sectionBounds.found)delete result.unpartitionedLines;
    return result;
  }
  root.addEventListener?.('storage',event=>{if(event.key?.startsWith(PREFIX)){const stored=event.key.slice(PREFIX.length);memory.delete(stored);const prefix=scope()?scope()+':':'';if(prefix&&!stored.startsWith(prefix))return;root.dispatchEvent?.(new root.CustomEvent('cr:review-session-change',{detail:{key:stored.slice(prefix.length),external:true}}));}});
  function exportDocument(document,extraKeys=[]){
    const keys=[context(document.bodyText??document.body??'',document.referenceBlocks||[]).key,partitionContext(document)?.key,...extraKeys].filter(Boolean);
    return [...new Set(keys)].map(key=>({key,record:read(key)}));
  }
  function importRecords(entries){
    for(const entry of entries||[]){
      if(!/^[a-f0-9]{64}$/.test(entry.key)||entry.record?.version!==1||!Array.isArray(entry.record.history)||!entry.record.states||!Number.isSafeInteger(entry.record.revision))throw new Error('人工复核记录无效。');
      const key=storageKey(entry.key),record=copy(entry.record);memory.set(key,record);
      try{if(persists())root.localStorage?.setItem(PREFIX+key,JSON.stringify(record));}catch(_){}
    }
  }
  return Object.freeze({context,digest,sliceBlock,mergeBlocks,partitionContext,applyPartition,exportDocument,importRecords,readRecord:read,writeRecord:write,
    clearScope(){const prefix=scope()?scope()+':':'';for(const key of memory.keys())if(prefix?key.startsWith(prefix):!key.includes(':'))memory.delete(key);},
    setPersistence(value){persistent=!!value;},get persistent(){return persists();},setScope(value){projectScope=String(value||'');},get scope(){return scope();}});
});
