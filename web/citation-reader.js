/* Clickable recognition links and a local-source correspondence card. */
(function(global){
  'use strict';
  function create({root,locateReference,verifyReference,onDecision}){
    let model=null,groups=new Map(),selection=new Map(),opener=null,activeGroup=null,request=null,generation=0;
    const external=new Map();
    const card=document.createElement('section');card.className='citation-popover cm-card';card.hidden=true;card.setAttribute('role','dialog');card.setAttribute('aria-label','引用与参考文献');card.setAttribute('aria-modal','false');document.body.appendChild(card);
    function close(restore=true){generation++;request?.abort();request=null;card.hidden=true;activeGroup=null;if(restore&&opener?.isConnected)opener.focus();}
    function position(){if(card.hidden)return;const rect=opener?.getBoundingClientRect();if(!rect)return;const width=Math.min(440,global.innerWidth-24);card.style.width=width+'px';card.style.left=Math.max(12,Math.min(global.innerWidth-width-12,rect.left))+'px';card.style.top=Math.max(12,Math.min(global.innerHeight-card.offsetHeight-12,rect.bottom+8))+'px';}
    function button(label,action,disabled=false){const el=document.createElement('button');el.type='button';el.className='td-btn';el.textContent=label;el.disabled=disabled;el.addEventListener('click',action);return el;}
    function render(focus=false){
      const members=groups.get(activeGroup);if(!members?.length){close();return;}
      const index=Math.min(selection.get(activeGroup)||0,members.length-1),cite=members[index];selection.set(activeGroup,index);
      request?.abort();request=null;const token=++generation;
      card.replaceChildren();
      const toolbar=document.createElement('div');toolbar.className='citation-popover-toolbar';toolbar.classList.toggle('citation-popover-toolbar-single',members.length===1);
      if(members.length>1){
        toolbar.append(button('上一项',()=>{selection.set(activeGroup,index-1);render(true);},index===0));
        const count=document.createElement('span');count.textContent=`${index+1} / ${members.length}`;toolbar.append(count,button('下一项',()=>{selection.set(activeGroup,index+1);render(true);},index===members.length-1));
      }
      toolbar.appendChild(button('关闭',()=>close()));card.appendChild(toolbar);
      const quote=document.createElement('blockquote');quote.textContent=cite.raw;if(members.length===1)toolbar.prepend(quote);else card.appendChild(quote);
      const status=document.createElement('p');status.className='citation-correspondence';status.textContent={matched:'已找到唯一对应文献',ambiguous:'多个候选，请核对',mismatch:'作者或年份不一致，请核对',review:'对应关系待核对'}[cite.correspondence]||'对应关系待核对';card.appendChild(status);
      if(cite.manualConfirmed)status.appendChild(document.createTextNode(' · 已人工确认对应关系'));
      const issues=model.issues.filter(issue=>issue.start===cite.start&&issue.end===cite.end);
      for(const issue of issues){
        const section=document.createElement('div');section.className='citation-card-issue';
        const label=document.createElement('strong');label.textContent=issue.tag;if(issue.literal)label.setAttribute('translate','no');section.appendChild(label);
        const p=document.createElement('div'),comparison=global.CitationConsistency?.renderIssueComparison(issue);
        if(comparison){
          quote.innerHTML=comparison.quoteHtml;p.innerHTML=comparison.descHtml;
          p.querySelectorAll('.citation-diff-jump').forEach(button=>button.addEventListener('click',()=>{
            if(button.dataset.comparisonTarget==='reference')locateReference(Number(button.dataset.referenceIndex),opener);
            else {opener?.scrollIntoView({block:'center',behavior:window.CitationMotion?.scrollBehavior()||'instant'});opener?.focus();}
            close(false);
          }));
        }else p.textContent=issue.desc;if(issue.literal)p.setAttribute('translate','no');
        section.appendChild(p);card.appendChild(section);
      }
      const ids=cite.candidateIDs?.length?cite.candidateIDs:cite.refIDs||[];
      const refs=ids.map(id=>model.refs.find(r=>r.id===id)).filter(Boolean);
      if(!refs.length){const p=document.createElement('p');p.textContent='尚未确认对应条目，可在参考文献列表中核对。';card.appendChild(p);}
      for(const ref of refs){
        const section=document.createElement('div');section.className='citation-card-reference';
        const label=document.createElement('small');label.textContent='文档原文 · 参考文献 '+(ref._idx+1);const raw=document.createElement('div');raw.className='cm-quote';
        if(ref.html&&typeof global.sanitizeEditorHtml==='function')raw.innerHTML=global.sanitizeEditorHtml(ref.html);
        else raw.textContent=ref.raw;
        section.append(label,raw);
        const ranking=cite.candidateRanking?.find(candidate=>candidate.id===ref.id);
        if(cite.correspondence!=='matched'&&ranking?.reasons.length){
          const reasons=document.createElement('small');reasons.textContent='候选依据：'+ranking.reasons.join('；');section.appendChild(reasons);
        }
        const actions=document.createElement('div');actions.className='citation-card-actions';section.appendChild(actions);
        actions.appendChild(button('转至参考文献列表',()=>{locateReference(ref._idx,opener);close(false);}));
        if(verifyReference){
          const key=ref.raw,lookup=global.CitationReportEngine.verificationQuery(ref.raw);
          const verifyButton=button(external.has(key)?'查看核验结果':'联网核验',async event=>{
            request?.abort();request=null;const trigger=event.currentTarget;trigger.setAttribute('aria-expanded','true');
            if(result.hidden&&external.has(key)){result.hidden=false;paintVerification(result,external.get(key),lookup);trigger.textContent='重新联网核验';return;}
            const controller=new AbortController();request=controller;trigger.disabled=true;result.hidden=false;paintVerificationMessage(result,'正在向公开索引查询…',lookup,true);
            try{
              const verified=await verifyReference(ref.raw,controller.signal);
              if(controller.signal.aborted||token!==generation||card.hidden)return;
              external.set(key,verified);paintVerification(result,verified,lookup);trigger.textContent='重新联网核验';
            }catch(error){if(!controller.signal.aborted&&token===generation)paintVerificationMessage(result,'联网核验失败；本地对应关系和原文仍已保留。',lookup);}
            finally{if(token===generation&&trigger.isConnected){trigger.disabled=false;if(controller.signal.aborted&&result.querySelector('[data-verification-pending]'))paintVerificationMessage(result,'核验已取消，可重新核验。',lookup);}}
          });verifyButton.setAttribute('aria-expanded','false');actions.appendChild(verifyButton);
          const result=document.createElement('div');result.className='citation-external-result';result.hidden=true;result.setAttribute('aria-live','polite');section.appendChild(result);
        }
        for(const [label,base] of [['网络搜索','https://www.bing.com/search'],['学术搜索','https://scholar.google.com/scholar']]){
          const link=document.createElement('a'),url=new URL(base);url.searchParams.set('q',ref.raw);
          link.className='td-btn';link.textContent=label;link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';actions.appendChild(link);
        }
        card.appendChild(section);
      }
      if(onDecision){
        const tools=document.createElement('details');tools.className='review-section citation-correction';
        const summary=document.createElement('summary');summary.textContent='人工纠正对应关系';tools.appendChild(summary);
        const search=document.createElement('input');search.type='search';search.className='review-field';search.placeholder='搜索参考文献作者、标题或年份';search.setAttribute('aria-label','搜索对应参考文献');tools.appendChild(search);
        const count=document.createElement('p');count.className='review-hint';count.setAttribute('role','status');tools.appendChild(count);
        const select=document.createElement('select');select.setAttribute('data-i18n-source','');select.className='review-field';select.setAttribute('aria-label','选择正确对应的参考文献');tools.appendChild(select);
        const preview=document.createElement('div');preview.className='review-reference-preview';tools.appendChild(preview);
        const actions=document.createElement('div');actions.className='review-edit-actions';
        const confirm=button('确认对应所选文献',()=>{const ref=model.refs.find(r=>r.id===select.value);if(ref){close(false);onDecision(cite,ref);}});confirm.classList.add('primary');
        const exclude=button('标记此处不是引用',()=>{close(false);onDecision(cite,null);});actions.append(confirm,exclude);tools.appendChild(actions);
        const update=()=>{const ref=model.refs.find(r=>r.id===select.value);preview.textContent=ref?.raw||'没有匹配的参考文献，请更换关键词。';preview.toggleAttribute('data-i18n-source',Boolean(ref));confirm.disabled=!ref;};
        const populate=()=>{const previous=select.value,q=search.value.trim().toLocaleLowerCase();select.replaceChildren();
          const matches=model.refs.filter(ref=>!q||ref.raw.toLocaleLowerCase().includes(q));
          for(const ref of matches){const option=document.createElement('option');option.value=ref.id;option.textContent=(ref._idx+1)+'. '+ref.raw;select.appendChild(option);}
          const preferred=previous||cite.refIDs?.length===1&&cite.refIDs[0];if(matches.some(ref=>ref.id===preferred))select.value=preferred;
          count.textContent=q?matches.length+' 条匹配文献':'共 '+matches.length+' 条参考文献';select.disabled=!matches.length;update();
        };
        search.addEventListener('input',populate);select.addEventListener('change',update);populate();
        const note=document.createElement('p');note.className='review-hint';note.textContent='仅改变本次引用的人工判断；作者或年份差异仍会提示，可在人工复核面板撤销。';tools.appendChild(note);card.appendChild(tools);
      }
      card.hidden=false;card.scrollTop=0;position();if(focus)card.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    }
    function paintLookupNotice(target,lookup){if(lookup?.notice){const p=document.createElement('p');p.className='citation-lookup-warning';p.textContent=lookup.notice;target.appendChild(p);}}
    function paintVerificationMessage(target,message,lookup,pending=false){target.replaceChildren();paintLookupNotice(target,lookup);const p=document.createElement('p');p.textContent=message;if(pending)p.dataset.verificationPending='';target.appendChild(p);position();}
    function paintVerification(target,result,lookup=result.query){
      target.replaceChildren();paintLookupNotice(target,lookup);const label=document.createElement('small');label.textContent='外部元数据 · '+(result.sources?.join(' / ')||'公开索引');target.appendChild(label);
      const state=document.createElement('p');state.textContent=result.notice?result.notice:result.status==='matched'?'来源记录相符（仍需核对原文）':result.status==='request-error'?(result.error||'请求失败，请重试'):result.status==='unmatched'?'索引暂无结果，不能据此判断文献不存在':'来源字段需复核';target.appendChild(state);
      for(const candidate of result.candidates?.slice(0,5)||[]){
        const section=document.createElement('div'),record=candidate.record;
        const p=document.createElement('p');p.setAttribute('translate','no');p.append(document.createTextNode(global.CitationI18n?.text('候选：')||'候选：'));p.append(document.createTextNode([record.title,record.authors?.join('、'),record.year,record.venue,record.doi?'DOI：'+record.doi:''].filter(Boolean).join(' · ')));section.appendChild(p);
        const sources=document.createElement('small');sources.textContent='候选来源：'+candidate.sources.join(' / ');section.appendChild(sources);
        const url=global.CitationReportEngine.verificationRecordURL(record);
        if(/^https?:\/\//i.test(url||'')){const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='查看候选来源';section.appendChild(document.createTextNode(' '));section.appendChild(link);}
        target.appendChild(section);
      }
      if(result.record){const p=document.createElement('p');p.setAttribute('translate','no');p.textContent=[result.record.title,result.record.year,result.record.venue].filter(Boolean).join(' · ');target.appendChild(p);}
      for(const check of result.checks||[]){
        const p=document.createElement('p'),yearWarning=check.label==='年份'&&['mismatch','review'].includes(check.status);
        p.textContent=yearWarning?`年份：参考文献 ${check.written||'未识别'}；索引记录 ${check.value} · ${check.status==='mismatch'?'不一致':'需核对'}`:check.label+'：'+check.value+' · '+(check.statusText||(check.status==='match'?'相符':check.status==='na'?'未提供／无法核验':'需核对'));
        if(yearWarning){
          p.className='citation-year-warning';
          const note=document.createElement('small');note.textContent=check.note||'请打开出版原文核验出版年份。';p.appendChild(note);
          const doi=global.CitationReportEngine.extractDOI(result.record?.doi),url=doi?'https://doi.org/'+doi:result.record?.url;
          if(/^https?:\/\//i.test(url||'')){const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='打开出版原文核验年份';p.appendChild(link);}
        }else if(check.note){
          p.className='citation-lookup-warning';
          const note=document.createElement('small');note.textContent=check.note;p.appendChild(note);
        }
        target.appendChild(p);
      }
      position();
    }
    function open(groupID,element,memberIndex){if(!groups.has(groupID))return;opener=element;activeGroup=groupID;
      const member=memberIndex??element?.dataset?.citationMember;
      if(member!==undefined&&Number.isInteger(Number(member))&&Number(member)>=0&&Number(member)<groups.get(groupID).length)selection.set(groupID,Number(member));
      render(true);
    }
    function click(event){const link=event.target.closest('[data-citation-group]');if(!link)return;event.stopPropagation();open(link.dataset.citationGroup,link);}
    root.addEventListener('click',click);
    root.addEventListener('keydown',event=>{const link=event.target.closest('[data-citation-group]');if(link&&['Enter',' '].includes(event.key)){event.preventDefault();event.stopPropagation();open(link.dataset.citationGroup,link);}});
    card.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}});
    document.addEventListener('pointerdown',event=>{if(!card.hidden&&!card.contains(event.target)&&!event.target.closest('[data-citation-group]'))close(false);});
    // Verification results and wrapped source text can grow after opening.
    // Keep the entire scrollable card within the viewport as its size changes.
    const cardResizeObserver=new ResizeObserver(position);cardResizeObserver.observe(card);
    global.addEventListener('resize',position);root.addEventListener('scroll',position,true);
    return {open,close,setModel(value){close(false);model=value;groups=new Map();for(const c of value.citations){if(!groups.has(c.groupID))groups.set(c.groupID,[]);groups.get(c.groupID).push(c);}selection=new Map([...selection].filter(([key])=>groups.has(key)));},clear(){close(false);model=null;groups.clear();selection.clear();external.clear();root.querySelectorAll('.citation-text-link').forEach(mark=>{mark.replaceWith(...mark.childNodes);});}};
  }
  // Wrap original text nodes, retaining nested problem marks and formatting.
  function markRange(root,start,end,groupID,memberIndex){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];let node,offset=0;
    while((node=walker.nextNode())){const length=node.nodeValue.length;nodes.push({node,start:offset,end:offset+length});offset+=length;}
    for(const item of nodes.reverse()){
      if(item.end<=start||item.start>=end)continue;
      const selected=item.node.splitText(Math.max(0,start-item.start));selected.splitText(Math.min(end,item.end)-Math.max(start,item.start));
      const mark=document.createElement('span');mark.className='citation-text-link';mark.dataset.citationGroup=groupID;if(Number.isInteger(memberIndex))mark.dataset.citationMember=String(memberIndex);mark.tabIndex=0;mark.setAttribute('role','button');mark.setAttribute('aria-label','查看引用与对应参考文献');selected.replaceWith(mark);mark.appendChild(selected);
    }
  }
  global.CitationReader=Object.freeze({create,markRange});
})(window);
