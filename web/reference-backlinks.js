/* Reference-to-body navigation; source text and correspondence verdicts stay untouched. */
(function(global,factory){
  const api=factory(global);
  if(typeof module==='object'&&module.exports)module.exports=api;else global.CitationReferenceBacklinks=api;
})(typeof window==='object'?window:globalThis,function(global){
  'use strict';
  function indexCitations(model){
    const index=new Map((model.refs||[]).map(ref=>[ref._idx,{ref,confirmed:[],pending:[]}]));
    const byID=new Map([...index.values()].map(entry=>[entry.ref.id,entry])),seen=new Set();
    for(const cite of [...(model.citations||[])].sort((a,b)=>a.start-b.start||a.end-b.end)){
      if(!Number.isInteger(cite.start)||!Number.isInteger(cite.end)||cite.end<=cite.start)continue;
      const confirmed=(cite.correspondence==='matched'||cite.manualConfirmed)&&cite.refIDs?.length===1;
      const ids=confirmed?cite.refIDs:[...new Set([...(cite.refIDs||[]),...(cite.candidateIDs||[])])];
      for(const id of ids){
        const entry=byID.get(id),key=JSON.stringify([id,cite.start,cite.end,cite.memberIndex??null,cite.memberSourceRanges||cite.sourceRanges||null]);
        if(!entry||seen.has(key))continue;
        seen.add(key);entry[confirmed?'confirmed':'pending'].push(cite);
      }
    }
    return index;
  }
  function contextSnippet(body,cite){
    const ranges=cite.memberSourceRanges||cite.sourceRanges||[[cite.start,cite.end]],start=ranges[0][0],end=ranges.at(-1)[1];
    const left=Math.max(0,start-48),right=Math.min(body.length,end+64),compact=text=>text.replace(/\s+/g,' ');
    return {before:(left?'…':'')+compact(body.slice(left,start)),quote:compact(ranges.map(([a,b])=>body.slice(a,b)).join(' … '))||cite.raw,after:compact(body.slice(end,right))+(right<body.length?'…':'')};
  }
  function create({root,locateCitation,pageAtCitation,onOpen}){
    let index=new Map(),body='',opener=null,activeIndex=null,epoch=0;
    const controls=new Set(),panel=document.createElement('section');
    panel.className='reference-backlink-popover';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','false');
    document.body.appendChild(panel);
    const text=message=>global.CitationI18n?.text(message)||message;
    function close(restore=false){
      panel.hidden=true;opener?.setAttribute('aria-expanded','false');activeIndex=null;
      if(restore&&opener?.isConnected)opener.focus({preventScroll:true});
    }
    function position(){
      if(panel.hidden)return;
      if(!opener?.isConnected||!opener.getClientRects().length){close();return;}
      const rect=opener.getBoundingClientRect(),width=Math.min(360,global.innerWidth-24);
      if(rect.bottom<0||rect.top>global.innerHeight){close();return;}
      panel.style.width=width+'px';
      panel.style.left=Math.max(12,Math.min(global.innerWidth-width-12,rect.right-width))+'px';
      const below=global.innerHeight-rect.bottom-20,above=rect.top-20,flip=below<Math.min(panel.scrollHeight,260)&&above>below;
      panel.style.maxHeight=Math.max(60,Math.min(global.innerHeight-24,flip?above:below))+'px';
      panel.style.top=Math.max(12,Math.min(global.innerHeight-panel.offsetHeight-12,flip?rect.top-panel.offsetHeight-8:rect.bottom+8))+'px';
    }
    function jump(cite,trigger,token=epoch){if(token!==epoch)return;close();locateCitation(cite,trigger);}
    function open(entry,trigger,token){
      if(token!==epoch)return;
      if(!panel.hidden&&opener===trigger){close(true);return;}
      close();onOpen?.();opener=trigger;activeIndex=entry.ref._idx;panel.replaceChildren();
      panel.setAttribute('aria-label','CiteRev · '+text('正文引用位置'));
      const head=document.createElement('div');head.className='reference-backlink-head';
      const title=document.createElement('span');title.textContent='CiteRev · '+text('正文引用位置');
      const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent=text('关闭');dismiss.addEventListener('click',()=>close(true));head.append(title,dismiss);panel.append(head);
      const ref=document.createElement('div');ref.className='reference-backlink-reference';ref.setAttribute('translate','no');ref.textContent=entry.ref.raw;panel.append(ref);
      for(const [kind,cites] of [['confirmed',entry.confirmed],['pending',entry.pending]]){
        if(!cites.length)continue;
        const heading=document.createElement('p');heading.className='reference-backlink-section';heading.textContent=text(kind==='confirmed'?`已确认 ${cites.length} 处引用`:`待核对 ${cites.length} 处候选引用`);panel.append(heading);
        cites.forEach((cite,i)=>{
          const button=document.createElement('button');button.type='button';button.className='reference-backlink-choice';
          const label=document.createElement('small'),page=pageAtCitation?.(cite);
          label.textContent=text(page?`第 ${page} 页 · 引用 ${i+1}`:`引用位置 ${i+1}`);button.append(label);
          const context=document.createElement('span'),snippet=contextSnippet(body,cite),mark=document.createElement('strong');
          context.setAttribute('translate','no');mark.textContent=snippet.quote;
          context.append(document.createTextNode(snippet.before),mark,document.createTextNode(snippet.after));button.append(context);
          button.addEventListener('click',()=>jump(cite,trigger,token));panel.append(button);
        });
      }
      trigger.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      trigger.setAttribute('aria-expanded','true');panel.hidden=false;panel.scrollTop=0;position();panel.querySelector('.reference-backlink-choice')?.focus({preventScroll:true});
    }
    function createControl(referenceIndex){
      for(const control of controls)if(!control.isConnected)controls.delete(control);
      const entry=index.get(referenceIndex);if(!entry||!entry.confirmed.length&&!entry.pending.length)return null;
      const token=epoch,button=document.createElement('button'),count=entry.confirmed.length;
      button.type='button';button.className='reference-backlink-control';button.dataset.backlinkReference=String(referenceIndex);button.setAttribute('data-source-ui','');button.setAttribute('translate','no');
      const icon=document.createElement('span');icon.textContent='↩';icon.setAttribute('aria-hidden','true');
      const label=document.createElement('span');label.textContent=text(count?`${count} 处`:'对应待核对');label.dataset.short=count?String(count):'?';button.append(icon,label);
      const single=count===1&&!entry.pending.length;
      const description=text(single?'跳至正文':count?`查看 ${count} 处正文引用`:`查看待核对的正文引用`)+(count&&entry.pending.length?' · '+text(`另有 ${entry.pending.length} 处待核对`):'');
      button.title='CiteRev · '+description;button.setAttribute('aria-label',description+' · CiteRev');
      if(!single){button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');}
      button.addEventListener('click',event=>{event.stopPropagation();if(token!==epoch)return;if(single){onOpen?.();jump(entry.confirmed[0],button,token);}else open(entry,button,token);});
      controls.add(button);return button;
    }
    const observer=new ResizeObserver(position);observer.observe(panel);
    document.addEventListener('pointerdown',event=>{if(!panel.hidden&&!panel.contains(event.target)&&!event.target.closest('.reference-backlink-control'))close();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){event.preventDefault();event.stopPropagation();close(true);}});
    global.addEventListener('scroll',position,true);global.addEventListener('resize',position);
    global.addEventListener('cr:locale-change',()=>{for(const control of [...controls]){const replacement=createControl(Number(control.dataset.backlinkReference));if(replacement){replacement.className=control.className;replacement.style.cssText=control.style.cssText;control.replaceWith(replacement);controls.delete(control);}}close();});
    function clear(){epoch++;close();index.clear();body='';for(const control of controls)control.remove();controls.clear();root.querySelectorAll('.has-reference-backlink').forEach(el=>el.classList.remove('has-reference-backlink'));}
    return {createControl,close,clear,setModel(model,source){clear();index=indexCitations(model);body=source||'';},get activeIndex(){return activeIndex;}};
  }
  return Object.freeze({indexCitations,contextSnippet,create});
});
