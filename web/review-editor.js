(function(global){
  'use strict';
  const views=new Map();
  function element(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
  function action(label,fn,className='td-btn small') {const b=element('button',className,label);b.type='button';b.addEventListener('click',fn);return b;}
  function section(parent,title,key){const d=element('details','review-section'),s=element('summary','',title);d.dataset.reviewSection=key;d.append(s);parent.append(d);return d;}
  function stateLabel(status){return {resolved:'已解决',ignored:'已忽略',open:'未处理'}[status]||'未处理';}
  function pill(status,text){const p=element('span','review-status',text||stateLabel(status));p.dataset.status=status;return p;}

  function adjustmentPanel(){
    let panel=document.getElementById('referenceAdjustmentControl');
    if(!panel){
      panel=element('section','reference-adjustment-control');panel.id='referenceAdjustmentControl';panel.hidden=true;panel.setAttribute('aria-labelledby','referenceAdjustmentTitle');
      const header=element('div','reference-adjustment-header'),title=element('h3','','调整参考文献');title.id='referenceAdjustmentTitle';
      header.append(title,action('收起',()=>setAdjustmentOpen(false),'td-btn small'));panel.append(header);
      const status=document.getElementById('localAnalysisStatus');if(status)status.after(panel);else document.getElementById('docView')?.prepend(panel);
    }
    return panel;
  }
  function setAdjustmentOpen(open,focus=true){
    const panel=adjustmentPanel();panel.hidden=!open;
    if(open){const region=panel.querySelector('.region-unconfirmed');if(region)region.open=true;}
    const trigger=document.getElementById('referenceAdjustmentTrigger');trigger?.setAttribute('aria-expanded',String(open));
    if(focus){if(open){panel.scrollIntoView({block:'start'});panel.querySelector('summary,button')?.focus({preventScroll:true});}else trigger?.focus({preventScroll:true});}
  }
  function mountRegion(region){const panel=adjustmentPanel();panel.querySelector('.reference-adjustment-header').after(region);}

  function renderRegion({result,partition,open=false,onApply,onUndo}){
    const lines=partition.rows,regions=partition.bounds?.referenceRegions||result.sectionBounds?.referenceRegions||[];
    const root=element('details','reference-region-control');root.id='referenceRegionControl';root.open=open;
    const summary=element('summary','region-summary'),title=element('span','region-title','调整参考文献区域');
    const confirmed=Boolean(result.sectionBounds?.found||partition.bounds),manual=Boolean(partition.bounds||result.sectionBounds?.manual);
    const badge=pill(confirmed?'neutral':'pending',confirmed?(manual?'人工调整':'自动识别'):'待确认');
    const range=element('span','region-current-range');
    summary.append(title,badge,range);root.append(summary);
    root.classList.toggle('region-unconfirmed',!confirmed);
    const body=element('div','region-body');root.append(body);
    body.append(element('p','review-hint','选择首条参考文献的起点和末条终点，范围前后的原文仍会保留。'));
    const regionSelect=element('select','review-field');regionSelect.setAttribute('aria-label','选择需要调整的参考文献区域');
    regions.forEach((r,i)=>{const o=element('option','',`参考文献区域 ${i+1}（原文行 ${r.referenceStart+1}–${r.referenceEnd}）`);o.value=String(i);regionSelect.append(o);});
    if(regions.length>1)body.append(regionSelect);
    const candidate=regions[0]||partition.bounds||result.sectionBounds?.candidates?.[0]||result.sectionBounds;
    const first=element('input','review-field'),last=element('input','review-field');
    for(const input of [first,last]){input.type='number';input.min='1';input.max=String(lines.length);input.step='1';input.setAttribute('aria-describedby','referenceRegionValidation');}
    first.value=String(Math.max(0,candidate?.referenceStart??candidate?.start??Math.floor(lines.length*.75))+1);
    last.value=String(candidate?.referenceEnd??candidate?.end??lines.length);
    const fields=element('div','region-fields');
    for(const [label,input] of [['起始行',first],['末行',last]]){const field=element('label','region-field'),text=element('span','',label);field.append(text,input);fields.append(field);}
    fields.append(element('span','region-total',`全文 ${lines.length} 行`));body.append(fields);
    // The header describes the applied range; editing fields only changes the preview below.
    range.textContent=confirmed?`原文行 ${first.value}–${last.value}`:'手动指定范围';
    const searchLabel=element('label','review-search'),search=element('input','review-field');
    search.type='search';search.placeholder='搜索作者、标题或原文关键词';search.setAttribute('aria-label','搜索参考文献区域原文');
    searchLabel.append(element('span','review-field-label','查找原文行'),search);body.append(searchLabel);
    const resultsStatus=element('p','region-results-status');resultsStatus.setAttribute('role','status');resultsStatus.setAttribute('aria-live','polite');body.append(resultsStatus);
    const picker=element('div','region-line-list');picker.tabIndex=0;picker.setAttribute('role','listbox');picker.setAttribute('aria-label','选择原文行作为区域边界');body.append(picker);
    let selected=Math.max(0,Number(first.value)-1),visible=[],busy=false;
    const lineActions=element('div','region-line-actions'),selectedLabel=element('span','review-hint');
    const setFirst=action('设为起点',()=>{first.value=String(selected+1);update();});
    const setLast=action('设为终点',()=>{last.value=String(selected+1);update();});
    lineActions.append(selectedLabel,setFirst,setLast);body.append(lineActions);
    const previews=element('div','reference-region-preview'),startPreview=element('div','region-boundary-preview'),endPreview=element('div','region-boundary-preview');
    const startMeta=element('span','review-field-label'),endMeta=element('span','review-field-label'),startText=element('p','region-source-preview'),endText=element('p','region-source-preview');
    startPreview.append(startMeta,startText);endPreview.append(endMeta,endText);previews.append(startPreview,endPreview);body.append(previews);
    const validation=element('p','review-feedback is-error');validation.id='referenceRegionValidation';validation.setAttribute('role','status');validation.setAttribute('aria-live','polite');body.append(validation);
    const footer=element('div','region-footer'),feedback=element('span','region-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
    const apply=action('使用指定区域',()=>commit(false),'td-btn primary'),undo=action('撤销区域调整',()=>commit(true),'td-btn');
    apply.dataset.regionAction='apply';undo.dataset.regionAction='undo';footer.append(undo,feedback,apply);body.append(footer);
    if(partition.history.length){const history=section(body,'区域调整记录（'+partition.history.length+'）','regions');for(const op of partition.history){const ranges=op.bounds?.referenceRegions||[op.bounds];history.append(element('p','review-region-history',ranges.filter(Boolean).map(r=>`原文行 ${r.referenceStart+1}–${r.referenceEnd}`).join('；')));}}
    function rangeError(){
      const a=Number(first.value),b=Number(last.value);
      if(!Number.isInteger(a)||a<1||!Number.isInteger(b)||b>lines.length||a>b)return `请输入 1–${lines.length} 的整数行号，起始行须早于或等于末行。`;
      if(regions.some((r,i)=>i!==Number(regionSelect.value)&&a-1<r.referenceEnd&&b>r.referenceStart))return '所选范围与其他参考文献区域重叠，请分别调整。';
      return '';
    }
    function valid(){return !rangeError();}
    function paintSelection(scroll=false){
      for(const row of picker.querySelectorAll('[role="option"]')){const index=Number(row.dataset.lineIndex),active=index===selected;row.setAttribute('aria-selected',String(active));
        const mark=row.querySelector('.region-line-marker');mark.textContent=index===Number(first.value)-1&&index===Number(last.value)-1?'起点 · 终点':index===Number(first.value)-1?'起点':index===Number(last.value)-1?'终点':'';}
      const row=picker.querySelector(`[data-line-index="${selected}"]`);
      if(row){picker.setAttribute('aria-activedescendant',row.id);if(scroll){if(row.offsetTop<picker.scrollTop)picker.scrollTop=row.offsetTop;else if(row.offsetTop+row.offsetHeight>picker.scrollTop+picker.clientHeight)picker.scrollTop=row.offsetTop+row.offsetHeight-picker.clientHeight;}}
      else picker.removeAttribute('aria-activedescendant');
      selectedLabel.textContent=visible.length?`已选原文行 ${selected+1}`:'没有可选原文行';setFirst.disabled=setLast.disabled=!visible.length||busy;
    }
    function populate(anchor){
      const center=Number.isInteger(anchor)?anchor:Number(first.value)-1;
      const q=search.value.trim().toLocaleLowerCase(),near=Math.max(0,center-5),matches=[];
      lines.forEach((line,i)=>{if(q?line.text.toLocaleLowerCase().includes(q):i>=near)matches.push(i);});visible=matches.slice(0,200);
      if(!visible.includes(selected))selected=visible[0]??-1;
      picker.replaceChildren();
      for(const i of visible){const line=lines[i],row=element('div','region-line');row.id='reference-region-line-'+i;row.dataset.lineIndex=String(i);row.setAttribute('role','option');
        const meta=element('div','region-line-meta');meta.append(element('span','',`${line.page?'第 '+line.page+' 页 · ':''}原文行 ${i+1}`),element('span','region-line-marker'));
        const source=element('div','region-line-text',line.text||'（空行）');if(line.text)source.setAttribute('translate','no');row.append(meta,source);
        row.addEventListener('click',()=>{selected=i;paintSelection();picker.focus({preventScroll:true});});picker.append(row);
      }
      if(!visible.length)picker.append(element('div','review-empty','未找到匹配原文，请更换关键词。'));
      resultsStatus.textContent=q?`${matches.length} 行匹配${matches.length>200?' · 显示前 200 行，请缩小搜索范围':''}`:`起点附近的原文 · 显示 ${visible.length} 行${matches.length>200?'，可搜索其他位置':''}`;
      picker.scrollTop=0;paintSelection(true);
    }
    function update(){
      const a=Number(first.value)-1,b=Number(last.value)-1,isValid=valid();
      first.setAttribute('aria-invalid',String(!Number.isInteger(a)||a<0||a>=lines.length||a>b));last.setAttribute('aria-invalid',String(!Number.isInteger(b)||b<0||b>=lines.length||b<a));
      startMeta.textContent=`起点${lines[a]?.page?' · 第 '+lines[a].page+' 页':''} · 原文行 ${first.value||'—'}`;
      endMeta.textContent=`终点${lines[b]?.page?' · 第 '+lines[b].page+' 页':''} · 原文行 ${last.value||'—'}`;
      startText.textContent=lines[a]?.text||'请输入有效行号';endText.textContent=lines[b]?.text||'请输入有效行号';startText.toggleAttribute('data-i18n-source',Boolean(lines[a]?.text));endText.toggleAttribute('data-i18n-source',Boolean(lines[b]?.text));
      validation.textContent=rangeError();
      feedback.textContent=isValid?`待应用范围：${b-a+1} 行`:'';
      apply.disabled=!isValid||busy;undo.disabled=!partition.history.length||busy;first.disabled=last.disabled=regionSelect.disabled=search.disabled=busy;paintSelection();
    }
    async function commit(isUndo){
      if(busy||!isUndo&&!valid())return;busy=true;update();root.setAttribute('aria-busy','true');feedback.textContent=isUndo?'正在撤销…':'正在应用并重新分析…';
      const focused=root.contains(document.activeElement);let failure;
      try{
        const applied=await (isUndo?onUndo():onApply(Number(first.value)-1,Number(last.value),Number(regionSelect.value)||0));if(applied===false)return;
        const current=document.getElementById(root.id);if(!current)return;
        current.open=true;const message=current.querySelector('.region-feedback');if(message)message.textContent=isUndo?'已撤销区域调整':'已应用指定区域';
        if(focused&&(document.activeElement===document.body||root.contains(document.activeElement)))current.querySelector(`[data-region-action="${isUndo?'undo':'apply'}"]`)?.focus({preventScroll:true});
      }catch(error){failure=error.message;}
      finally{busy=false;root.removeAttribute('aria-busy');if(root.isConnected){update();if(failure){validation.textContent=failure;feedback.textContent='';}}}
    }
    first.addEventListener('input',update);last.addEventListener('input',update);search.addEventListener('input',()=>populate());
    regionSelect.addEventListener('change',()=>{const r=regions[Number(regionSelect.value)];first.value=String(r.referenceStart+1);last.value=String(r.referenceEnd);selected=r.referenceStart;range.textContent=`原文行 ${r.referenceStart+1}–${r.referenceEnd}`;populate();update();});
    picker.addEventListener('keydown',event=>{const index=visible.indexOf(selected);let next;
      if(event.key==='ArrowDown')next=Math.min(visible.length-1,index+1);else if(event.key==='ArrowUp')next=Math.max(0,index-1);else if(event.key==='Home')next=0;else if(event.key==='End')next=visible.length-1;else return;
      event.preventDefault();if(visible[next]!==undefined){selected=visible[next];paintSelection(true);}
    });
    root.addEventListener('toggle',()=>{if(root.open&&root.isConnected)requestAnimationFrame(()=>paintSelection(true));});
    populate();update();return root;
  }

  function render({context,model,comments,onChange}){
    let panel=document.getElementById('reviewSessionPanel');
    if(!panel){panel=element('details','review-session-panel');panel.id='reviewSessionPanel';document.getElementById('cmList').after(panel);}
    const adjustments=adjustmentPanel(),oldRefs=adjustments.querySelector('#referenceEntryControl');
    const same=panel.dataset.reviewKey===context.key,state=same?(views.get(context.key)||{}):{};
    if(same){state.open=panel.open;state.scroll=panel.scrollTop;state.expanded=[...panel.querySelectorAll('[data-review-section][open]'),...(oldRefs?.querySelectorAll('[data-review-section][open]')||[])].map(d=>d.dataset.reviewSection);state.referencesOpen=oldRefs?.open;
      state.rawScroll=oldRefs?.querySelector('textarea')?.scrollTop||0;
      const oldSelect=oldRefs?.querySelector('select');if(oldSelect){state.index=Number(oldSelect.value);state.reference=oldSelect.selectedOptions[0]?.dataset.referenceKey;}
      const active=document.activeElement;if(panel.contains(active)||oldRefs?.contains(active))state.focus=active.dataset.reviewFocus;
    }
    oldRefs?.remove();
    views.set(context.key,state);panel.dataset.reviewKey=context.key;panel.replaceChildren();panel.open=Boolean(state.open);
    const summary=element('summary','review-panel-summary');
    summary.append(element('span','','处理记录'));panel.append(summary);
    const states=[...new Map(comments.flatMap(c=>c.reviewEntries||[]).map(x=>[x.id,context.state(x.id).status])).values()];
    const progress=element('div','review-progress');for(const status of ['open','resolved','ignored'])progress.append(pill(status,`${stateLabel(status)} ${states.filter(s=>s===status).length}`));panel.append(progress);
    const notice=element('p','review-save-status');notice.hidden=true;notice.setAttribute('role','status');panel.append(notice);
    function error(message,target=notice){target.hidden=false;target.textContent=message;target.classList.add('is-error');}
    if(context.saved===false)error('浏览器暂存失败：关闭页面后可能丢失本次判断。');
    const saved=ok=>{if(!ok)error('浏览器暂存失败：关闭页面后可能丢失本次判断。');onChange();};
    function button(label,fn,disabled=false,key=label){const b=action(label,()=>{try{saved(fn());}catch(e){error(e.message);}});b.disabled=disabled;b.dataset.reviewFocus=key;return b;}
    const citationHistory=context.history.filter(op=>op.kind==='citation'),referenceHistory=context.history.filter(op=>['split','merge','boundary'].includes(op.kind));
    const history=element('div','review-history');history.append(element('span','review-hint','已保存 '+citationHistory.length+' 次引用判断'),button('撤销上一次引用判断',()=>context.undo('citation'),!citationHistory.length));panel.append(history);
    if(context.citationDecisions.length){
      const decisions=section(panel,'已确认的引用判断（'+context.citationDecisions.length+'）','decisions');
      for(const [i,decision] of context.citationDecisions.entries()){
        const row=element('div','review-saved-entry');row.append(element('p','review-entry-quote',decision.raw),element('p','review-hint',decision.action==='exclude'?'此处不是引用':'对应参考文献 '+(decision.referenceIndex+1)),button(decision.action==='exclude'?'恢复引用识别':'撤销此对应确认',()=>context.resetCitation(decision),false,'decision-'+i));decisions.append(row);
      }
    }
    const refs=section(adjustments,'拆分／合并参考文献','references'),select=element('select','review-field');refs.id='referenceEntryControl';refs.open=state.referencesOpen??!document.getElementById('referenceRegionControl');select.setAttribute('aria-label','选择需要纠正的参考文献');select.setAttribute('data-i18n-source','');select.dataset.reviewFocus='reference';
    const referenceNotice=element('p','review-save-status');referenceNotice.hidden=true;referenceNotice.setAttribute('role','status');refs.append(referenceNotice);
    if(context.saved===false)error('浏览器暂存失败：关闭页面后可能丢失本次调整。',referenceNotice);
    function referenceButton(label,fn,disabled=false){const b=action(label,()=>{try{if(!fn())error('浏览器暂存失败：关闭页面后可能丢失本次调整。',referenceNotice);onChange();}catch(e){error(e.message,referenceNotice);}});b.disabled=disabled;b.dataset.reviewFocus=label;return b;}
    context.blocks.forEach((b,i)=>{const o=element('option','',(i+1)+'. '+b.text.slice(0,90));o.value=String(i);o.dataset.referenceKey=b.reviewReferenceKey;select.append(o);});refs.append(select);
    const previous=context.blocks.findIndex(b=>b.reviewReferenceKey===state.reference);if(context.blocks.length)select.value=String(previous>=0?previous:Math.min(state.index||0,context.blocks.length-1));
    refs.append(element('p','review-hint','在原文的两个条目之间放置光标，即可预览拆分位置。'));
    const raw=element('textarea','review-field');raw.readOnly=true;raw.rows=5;raw.setAttribute('aria-label','参考文献原文，在拆分位置放置光标');raw.dataset.reviewFocus='raw';refs.append(raw);
    const preview=element('div','review-edit-preview');preview.hidden=true;refs.append(preview);
    const feedback=element('p','review-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');refs.append(feedback);
    const actions=element('div','review-edit-actions'),split=referenceButton('在光标处拆分',()=>context.split(Number(select.value),raw.selectionStart),true),merge=referenceButton('与下一条合并',()=>context.merge(Number(select.value)),!context.blocks.length),confirm=referenceButton('确认当前条目边界',()=>context.confirmBoundary(Number(select.value)),!context.blocks.length);
    actions.append(split,merge,confirm);refs.append(actions);
    function previewSplit(){
      const offset=raw.selectionStart,left=raw.value.slice(0,offset),right=raw.value.slice(offset),valid=Boolean(left.trim()&&right.trim())&&raw.selectionStart===raw.selectionEnd;
      split.disabled=!valid;preview.replaceChildren();preview.hidden=!valid;
      if(valid){preview.append(element('span','review-field-label','拆分预览'),element('p','',left),element('p','',right));feedback.textContent='将拆分为以上两条参考文献。';}
      else feedback.textContent=raw.value?'请将光标放在两个非空条目之间。':'当前没有可纠正的参考文献。';
      state.cursor=offset;
    }
    function update(){raw.value=context.blocks[Number(select.value)]?.text||'';raw.setSelectionRange(0,0);merge.disabled=!context.blocks[Number(select.value)+1];previewSplit();
      const next=context.blocks[Number(select.value)+1];merge.title=next?'将与下一条合并：'+next.text:'已是最后一条参考文献';}
    const cursor=state.cursor;
    select.addEventListener('change',update);raw.addEventListener('click',previewSplit);raw.addEventListener('keyup',previewSplit);raw.addEventListener('select',previewSplit);update();
    if(cursor&&state.focus==='raw'){raw.setSelectionRange(Math.min(cursor,raw.value.length),Math.min(cursor,raw.value.length));previewSplit();}raw.scrollTop=state.rawScroll||0;
    const nextPreview=section(refs,'查看下一条（合并预览）','next'),nextText=element('p','review-entry-quote');nextPreview.append(nextText);
    const updateNext=()=>{nextText.textContent=context.blocks[Number(select.value)+1]?.text||'已是最后一条，没有下一条可合并。';};select.addEventListener('change',updateNext);updateNext();
    const referenceLog=section(refs,'条目调整记录（'+referenceHistory.length+'）','reference-history');
    if(!referenceHistory.length)referenceLog.append(element('p','review-empty','尚无条目调整记录。'));
    for(const op of referenceHistory)referenceLog.append(element('p','review-entry-quote',{split:'拆分参考文献',merge:'合并相邻参考文献',boundary:'确认条目边界'}[op.kind]));
    referenceLog.append(referenceButton('撤销上一次条目调整',()=>context.undo('references'),!referenceHistory.length));
    const entries=context.storedStates().filter(x=>x.status!=='open'||x.note),handled=section(panel,'问题处理（'+entries.length+'）','handled');
    if(!entries.length)handled.append(element('p','review-empty','尚无处理记录。'));
    for(const entry of entries){
      const row=element('div','review-saved-entry');row.append(pill(entry.status),element('strong','review-entry-title',entry.tag||'问题'),element('p','review-entry-quote review-original-text',entry.quote||''));
      if(entry.note){const note=element('p','review-hint');note.append(element('span','','备注：'),element('span','review-user-note',entry.note));row.append(note);}row.append(button('恢复为未处理',()=>context.setStates([{id:entry.id}],'open'),false,'restore-'+entry.id));handled.append(row);
    }
    for(const d of [...panel.querySelectorAll('[data-review-section]'),...refs.querySelectorAll('[data-review-section]')])d.open=Boolean(state.expanded?.includes(d.dataset.reviewSection));
    panel.scrollTop=state.scroll||0;
    if(state.focus&&(document.activeElement===document.body||panel.contains(document.activeElement)||adjustments.contains(document.activeElement))){const target=[...panel.querySelectorAll('[data-review-focus]'),...refs.querySelectorAll('[data-review-focus]')].find(el=>el.dataset.reviewFocus===state.focus);if(target&&!target.disabled)target.focus({preventScroll:true});}state.focus=null;
    for(const card of document.querySelectorAll('#cmList .cm-card')){
      const comment=comments.find(c=>c.cmid===card.dataset.cmid);if(!comment?.reviewEntries?.length)continue;
      const key=comment.reviewEntries[0].id,details=section(card,'备注'+(context.state(key).note?(global.CitationReviewSession?.persistent===false?' · 已记录':' · 已保存'):''),'note');details.classList.add('review-note');details.open=Boolean(state.notes?.[key]);
      details.addEventListener('toggle',()=>{(state.notes||(state.notes={}))[key]=details.open;});
      const note=element('textarea','review-field');note.rows=2;note.maxLength=2000;note.placeholder='记录核对依据或处理说明…';note.setAttribute('aria-label','备注');note.value=context.state(key).note||'';
      note.addEventListener('change',()=>{if(global.CitationReviewerPage?.resultsState&&global.CitationReviewerPage.resultsState!=='current')return;state.notes||(state.notes={});state.notes[key]=true;saved(context.setStates(comment.reviewEntries,undefined,note.value));});details.append(note);
      // Editing notes and correction controls must not trigger the card's source jump.
      details.addEventListener('click',e=>e.stopPropagation());
      const cite=model.citations.find(c=>c.start===comment.start&&c.end===comment.end);
      if(cite){const b=action('纠正对应关系',e=>{e.stopPropagation();global.CitationReviewerPage.openCitation(cite,b);},'cm-act cm-correct');card.querySelector('.cm-actions').insertBefore(b,card.querySelector('.cm-more'));}
    }
  }
  global.CitationReviewEditor=Object.freeze({render,renderRegion,mountRegion,setAdjustmentOpen});
})(window);
