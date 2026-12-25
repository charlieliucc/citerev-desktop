/* Evidence from the completed check, presented locally for manual review. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CitationDecisionBasis=api;
})(typeof window==='object'?window:globalThis,function(root){
  'use strict';
  const methods={
    'pdf-link':'PDF 内部链接','word-link':'Word 内部链接',
    'reference-name-search':'参考文献作者反查','table-cell':'表格单元格识别',
    'author-year-token-recall':'作者与年份词元召回','surname-year-search':'姓氏与年份检索'
  };
  const correspondence={matched:'已找到唯一对应文献',ambiguous:'多个候选，请核对',mismatch:'作者或年份不一致，请核对',review:'对应关系待核对','personal-communication':'个人通讯'};
  function describe(issue={},context={}){
    const refs=context.refs||[],citations=context.citations||[],blocks=context.blocks||[];
    const citation=issue.referenceIndex==null&&Number.isInteger(issue.start)
      ?citations.find(c=>c.start===issue.start&&c.end===issue.end&&(issue.memberIndex==null||c.memberIndex===issue.memberIndex)):null;
    const fields=[];
    const field=(label,value)=>{if(value!==undefined&&value!==null&&String(value).trim())fields.push({label,value:String(value)});};
    if(citation){
      field('识别作者',citation.authorsRaw||citation.authors?.map(a=>a.surname).join('、'));
      field('识别年份',citation.year);
      field('识别编号',citation.number||citation.label);
    }
    const current=refs.find(r=>r._idx===issue.referenceIndex);
    if(current){field('识别作者',current.head||current.authors?.map(a=>a.surname).join('、'));field('识别年份',current.year);}
    const method=issue.matchMethod||citation?.matchMethod;
    const related=new Map();
    function add(ref,role){if(ref&&!related.has(ref._idx))related.set(ref._idx,{index:ref._idx,text:ref.raw||blocks[ref._idx]?.text||'',role,
      reasons:citation?.candidateRanking?.find(c=>c.id===ref.id)?.reasons||[],
      uncertain:ref.fieldEvidence?.boundary?.status==='uncertain'||ref.fieldEvidence?.author?.status==='uncertain'||ref.fieldEvidence?.date?.status==='uncertain'});}
    if(current)add(current,'当前参考文献');
    if(citation){
      for(const id of [...(citation.refIDs||[]),...(citation.candidateIDs||[])]){
        const confirmed=(citation.manualConfirmed||citation.correspondence==='matched')&&citation.refIDs?.includes(id);
        add(refs.find(r=>r.id===id),confirmed?'对应参考文献':'候选参考文献');
      }
    }
    // A reference-list navigation destination is not a matching candidate.
    if(issue.comparison?.kind!=='reference-list')for(const ref of issue.comparison?.references||[]){
      if(!related.has(ref.index)){
        const parsed=refs.find(r=>r._idx===ref.index);
        if(parsed)add(parsed,'对照参考文献');
        else related.set(ref.index,{index:ref.index,text:ref.text,role:'对照参考文献',reasons:[]});
      }
    }
    const items=issue.basisIssues?.length?issue.basisIssues:[issue];
    if(current&&items.some(x=>(x.meta||x.tag||x.label)==='字母顺序'))add(refs.find(r=>r._idx===current._idx-1),'上一条参考文献');
    const checks=items.map(x=>{
      let text=x.basisDescription??x.message??x.desc??'';
      // Keep the explanation and source evidence separate only when the
      // candidate suffix exactly repeats the references displayed below.
      const marker=/(?:^|\s)候选：\s*/u.exec(text);
      if(marker){const normalized=value=>value.replace(/\s+/gu,' ').trim();
        const suffix=normalized(text.slice(marker.index+marker[0].length)),sources=[...related.values()].map(ref=>normalized(ref.text));
        if(suffix&&(sources.includes(suffix)||suffix===sources.join('；')))text=text.slice(0,marker.index).trimEnd();
      }
      return {label:x.meta||x.tag||x.label||issue.tag||'问题说明',text,
        literal:Boolean(x.literal||x.literalDescription),sections:x.apaSections||[]};
    });
    const profile=context.profile;
    return {title:issue.tag||'问题说明',literal:Boolean(issue.literal),quote:issue.quote||issue.raw||'',page:issue.page||null,
      low:issue.confidence==='low',checks,fields,references:[...related.values()],
      method:methods[method]||'',status:correspondence[citation?.correspondence]||'',manual:Boolean(citation?.manualConfirmed),
      uncertainBoundary:citation?.structure?.boundary?.status==='uncertain'||current?.fieldEvidence?.boundary?.status==='uncertain',
      uncertainFields:current?.fieldEvidence?.author?.status==='uncertain'||current?.fieldEvidence?.date?.status==='uncertain',
      noMatch:issue.check==='missing',scope:issue.issueScope==='format'?'format':'basic',
      profile:profile?{name:profile.name,id:profile.id,version:profile.version}:null};
  }
  let dialog=null,opener=null;
  function element(tag,className,text,literal=false){
    const node=root.document.createElement(tag);if(className)node.className=className;
    if(text!==undefined)node.textContent=String(text);
    if(literal)node.setAttribute('translate','no');return node;
  }
  function section(parent,title){const node=element('section','basis-section');node.append(element('h3','',title));parent.append(node);return node;}
  function close(restore=true){
    if(!dialog)return;
    const previous=dialog;dialog=null;previous.close();previous.remove();
    const trigger=opener;opener=null;if(restore&&trigger?.isConnected&&!trigger.disabled)trigger.focus({preventScroll:true});
  }
  function open(data,{trigger=root.document.activeElement,locate}={}){
    close(false);opener=trigger;
    const modal=element('dialog','decision-basis-dialog');dialog=modal;
    modal.setAttribute('aria-labelledby','decisionBasisTitle');modal.setAttribute('aria-modal','true');
    const header=element('header','basis-header'),heading=element('div','basis-heading'),title=element('h2','','判定依据');title.id='decisionBasisTitle';
    const subtitle=element('p','basis-subtitle','查看原文与判定证据');subtitle.id='decisionBasisSubtitle';heading.append(title,subtitle);modal.setAttribute('aria-describedby',subtitle.id);
    const dismiss=element('button','basis-close');dismiss.type='button';dismiss.autofocus=true;dismiss.setAttribute('aria-label','关闭');dismiss.title='关闭';
    const cross=element('span','','×');cross.setAttribute('aria-hidden','true');dismiss.append(cross);dismiss.addEventListener('click',()=>close());header.append(heading,dismiss);modal.append(header);
    const body=element('div','basis-body');modal.append(body);
    const explanation=element('section','basis-overview');explanation.setAttribute('aria-label','本次判定');body.append(explanation);
    const result=element('p','basis-result',data.title,data.literal);result.dataset.tone=data.low?'review':'finding';explanation.append(result);
    for(const check of data.checks){const item=element('div','basis-check');
      if(data.checks.length>1)item.append(element('h4','',check.label,check.literal));
      item.append(element('p','',check.text||'本次结果未保留更详细的判定说明，请对照原文复核。',check.literal));
      if(check.sections.length)item.append(element('p','basis-meta','APA 7 · § '+check.sections.join('、'),true));explanation.append(item);
    }
    if(data.low)explanation.append(element('p','basis-notice','低置信度提示，请结合原文复核。'));
    if(data.uncertainBoundary)explanation.append(element('p','basis-notice','条目或引用边界尚未确认，请先核对识别范围。'));
    if(data.quote){const source=section(body,'检查原文');source.classList.add('basis-source');
      if(data.page)source.querySelector('h3').append(element('span','basis-page',`原文第 ${data.page} 页`));
      source.append(element('blockquote','basis-quote',data.quote,true));
    }
    const comparisons=data.references.filter(ref=>ref.role!=='当前参考文献'||ref.text!==data.quote);
    if(comparisons.length||data.manual){const matching=section(body,data.status?'对应关系':'参考文献对照');
      if(data.status)matching.append(element('p','basis-match-status',data.status));
      if(data.manual)matching.append(element('p','basis-notice','已人工确认对应关系；作者、年份及格式差异仍需分别核对。'));
      for(const ref of comparisons){const card=element('article','basis-reference'),label=element('h4');label.append(element('span','',ref.role),root.document.createTextNode(' · '+(ref.index+1)));card.append(label,element('blockquote','basis-quote',ref.text,true));
        if(ref.reasons.length){const reasons=element('ul','basis-reasons');for(const reason of ref.reasons)reasons.append(element('li','',reason));card.append(reasons);}
        if(ref.uncertain)card.append(element('p','basis-notice','此条目的作者、年份或边界尚需核对。'));matching.append(card);
      }
    }
    if(data.noMatch)body.append(element('p','basis-guidance','在本次已识别的参考文献中未找到对应条目，请核对参考文献区域及条目切分。'));
    const details=element('details','basis-details'),summary=element('summary','','识别与规则');details.append(summary);
    const detailBody=element('div','basis-details-body');details.append(detailBody);body.append(details);
    if(data.fields.length||data.method||data.uncertainFields){const recognition=section(detailBody,'识别信息'),dl=element('dl','basis-fields');
      for(const f of data.fields)dl.append(element('dt','',f.label),element('dd','',f.value,true));
      if(data.method)dl.append(element('dt','','识别方式'),element('dd','',data.method));recognition.append(dl);
      if(data.uncertainFields)recognition.append(element('p','basis-notice','作者或年份尚未可靠识别，请对照原文核对。'));
    }
    const rule=section(detailBody,'检查依据');
    rule.append(element('p','',data.scope==='format'?'引用格式检查':'引用一致性检查'));
    if(data.scope==='format'&&data.profile){const profile=element('p');profile.append(element('span','',data.profile.name,data.profile.id!=='apa7'));if(data.profile.version)profile.append(element('span','',' · '+data.profile.version,true));rule.append(profile);}
    const footer=element('footer','basis-footer');
    const done=element('button','basis-done','关闭');done.type='button';done.addEventListener('click',()=>close());footer.append(done);
    if(locate){const button=element('button','basis-locate','定位原文');button.type='button';button.addEventListener('click',()=>{close(false);locate();});footer.append(button);}
    modal.append(footer);
    modal.addEventListener('cancel',event=>{event.preventDefault();close();});
    let outside=false;
    const isOutside=event=>{const r=modal.getBoundingClientRect();return event.target===modal&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom);};
    modal.addEventListener('pointerdown',event=>{outside=isOutside(event);});
    modal.addEventListener('click',event=>{if(outside&&isOutside(event))close();outside=false;});
    root.document.body.append(modal);root.CitationI18n?.translateDOM(modal);modal.showModal();body.scrollTop=0;
  }
  return Object.freeze({describe,open,close});
});
