/* Desktop-only, explicit local saving. No original document is persisted by this module. */
(function(){
  'use strict';
  const api=window.electronAPI,ws=window.CitationWorkspace,review=window.CitationReviewSession;
  if(!api?.reviewRequest||!ws||window.parent!==window||location.protocol!=='citerev:')return;
  const request=input=>api.reviewRequest(input),clone=value=>structuredClone(value),frame=document.getElementById('workspaceFrame');
  let active=null,source=null,keys=new Set(),dirty=false,saving=null,suspended=0,mutation=0,loading=0,importing=false;
  review.setPersistence(false);
  const css=document.createElement('link');css.rel='stylesheet';css.href='css/desktop-review.css';document.head.append(css);
  const actions=document.createElement('div');actions.className='desktop-review-actions';
  const saveButton=document.createElement('button');saveButton.id='desktopSaveReview';saveButton.type='button';saveButton.className='workspace-btn';saveButton.textContent='保存审查进度';
  const status=document.createElement('span');status.id='desktopReviewStatus';status.className='desktop-review-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');saveButton.setAttribute('aria-describedby',status.id);actions.append(saveButton,status);(document.getElementById('workspaceReviewMenuGroup')||document.querySelector('.workspace-menu-content')||document.querySelector('.workspace-top')).append(actions);
  function render(){status.textContent=saving?'正在保存…':importing?'正在导入论文…':!active?'导入论文后可保存':dirty?'有未保存的审查修改':active.savedAt?'已保存到本机':'审查进度尚未保存';saveButton.disabled=!active||!!saving||importing;const dot=document.querySelector('.workspace-unsaved-dot');if(dot)dot.hidden=!dirty;}
  function notify(message,error=false){ws.notify(message,error);}
  function change(event){
    if(suspended||importing||!active)return;
    if(event?.detail?.key&&/^[a-f0-9]{64}$/.test(event.detail.key))keys.add(event.detail.key);
    mutation++;dirty=true;render();
  }
  async function beforeImport(file,prepared,linkedSource){
    if(saving)await saving;
    if(dirty&&!window.confirm('当前审查修改尚未保存。是否不保存并继续导入？'))throw new Error('已保留当前审查，请先点击「保存审查进度」。');
    const oldDocument=await ws.peek(),previous={active,source,keys:new Set(keys),dirty,scope:review.scope,records:review.exportDocument(oldDocument,[...keys]),profile:window.CitationRuleRuntime.activeProfile,options:clone(window.CitationReview.snapshot()),bannerHidden:banner.hidden,bannerMessage:message.textContent};
    const generation=++loading;
    async function rollback(){
      if(generation!==loading)return;
      suspended++;
      try{
        active=previous.active;source=previous.source;keys=previous.keys;dirty=previous.dirty;importing=false;
        review.setScope(previous.scope);review.clearScope();review.importRecords(previous.records);
        await window.CitationDesktop.setReviewRule(previous.profile);
        window.CitationReview.change(previous.options);
        await request({action:'watch',token:source?.token||null,sourceID:active?.sourceID});
        banner.hidden=previous.bannerHidden;message.textContent=previous.bannerMessage;render();
      }finally{suspended--;}
    }
    suspended++;
    try{
      let next=null,linked=null;
      if(file){
        const identity=prepared?.document||await window.CitationAnalysis.identify(file),loaded=await request({action:'load',sourceID:identity.sourceID});
        if(generation!==loading)throw new Error('导入已被新的操作替换。');
        next=loaded.record?clone(loaded.record):{sourceID:identity.sourceID,fileName:file.name,revision:0,results:{},reviews:[]};next.fileName=file.name;
        review.setScope(identity.sourceID);review.clearScope();review.importRecords(next.reviews);
        try{linked=linkedSource||await api.registerSourceFile(file);}catch(_){/* File objects created from a drop handoff may lack a disk path. */}
        await window.CitationDesktop.setReviewRule(prepared?.ruleProfile||next.ruleProfile||null);
        if(prepared?.reviewOptions||next.reviewOptions)window.CitationReview.change(prepared?.reviewOptions||next.reviewOptions);
        next.restoreNotice=loaded.corrupt?'已保存的记录无法读取；原记录保留，点击保存时会备份后替换。':loaded.record?'已恢复上次手动保存的审查记录。':'';
      }else{review.setScope('');await window.CitationDesktop.setReviewRule(null);}
      active=next;source=linked;keys=new Set(next?.reviews?.map(entry=>entry.key)||[]);dirty=false;importing=!!file;render();
      await request({action:'watch',token:linked?.token||null,sourceID:next?.sourceID});
    }catch(error){await rollback();throw error;}finally{suspended--;}
    return rollback;
  }
  function capture(){
    if(importing||!active)return;
    try{
      const child=frame.contentWindow,snapshot=child.CitationReviewerPage?.getReviewSnapshot();
      if(snapshot?.sourceID===active.sourceID){active.results[snapshot.scope]=clone(snapshot);const key=child.CitationReviewerPage.getReviewKey();if(key)keys.add(key);}
      // Read the existing report API only; report generation/export belongs to its own workflow.
      const report=child.CitationReportPage?.getReportSnapshot();
      if(report&&!report.verificationPending&&child.CitationWorkspaceBridge?.sourceID===active.sourceID)active.results.report=clone(report);
    }catch(_){}
  }
  async function save(){
    if(saving)return saving;
    if(importing)throw new Error('正在导入论文，请完成检查后再保存。');
    if(!active)throw new Error('请先导入 Word 或 PDF 论文并完成检查。');
    const current=active;
    saving=(async()=>{
      const document=await ws.peek();
      if(document.sourceID!==current.sourceID)throw new Error('当前内容已改变，请重新导入论文后保存，避免覆盖其他文件的记录。');
      // Wait for an already running local check; saving never starts analysis.
      await frame.contentWindow.CitationReviewerPage?.whenReviewReady?.();
      capture();
      if(!Object.keys(current.results).length)throw new Error('请先完成一次检查，再保存审查进度。');
      const version=mutation;
      const record={sourceID:current.sourceID,fileName:document.fileName,revision:current.revision,parserVersion:window.CitationAnalysis.VERSION,
        ruleProfile:window.CitationRuleRuntime.activeProfile,reviewOptions:window.CitationReview.snapshot(),reviews:review.exportDocument(document,[...keys]),results:clone(current.results)};
      const result=await request({action:'save',record});
      if(active===current){Object.assign(active,result);dirty=version!==mutation;}
      window.dispatchEvent(new CustomEvent('cr:review-saved',{detail:clone({...record,...result})}));
      notify('审查进度已保存到本机。下次导入同一份论文可继续审查。');return result;
    })();render();
    try{return await saving;}finally{saving=null;render();}
  }
  saveButton.addEventListener('click',()=>save().catch(error=>notify('保存失败：'+error.message,true)));
  window.addEventListener('cr:workspace-imported',()=>{importing=false;banner.hidden=true;if(active?.restoreNotice){notify(active.restoreNotice);active.restoreNotice='';}render();});
  window.addEventListener('cr:batch-saved',event=>{if(active?.sourceID===event.detail.sourceID){Object.assign(active,{revision:event.detail.revision,savedAt:event.detail.savedAt});render();}});
  window.addEventListener('cr:review-session-change',change);
  window.addEventListener('cr:review-change',change);window.addEventListener('cr:rule-ready',change);
  window.addEventListener('cr:workspace-change',()=>{if(!suspended&&active)change();});
  frame.addEventListener('load',()=>{
    try{
      const child=frame.contentWindow;
      child.addEventListener('cr:review-session-change',change);
      child.addEventListener('cr:review-results',event=>{if(event.detail?.sourceID===active?.sourceID){capture();change();}});
    }catch(_){}
  });
  // A source update is a prompt. It never saves or starts network verification.
  const banner=document.createElement('div');banner.id='desktopSourceBanner';banner.className='desktop-source-banner';banner.hidden=true;
  const message=document.createElement('span'),reimport=document.createElement('button');reimport.type='button';reimport.className='workspace-btn';reimport.textContent='重新导入';banner.append(message,reimport);document.querySelector('.workspace-top').after(banner);
  reimport.addEventListener('click',async()=>{try{if(!source?.token)return document.getElementById('workspaceImport').click();const updated=await request({action:'readSource',token:source.token});await ws.importFile(new File([updated.bytes],updated.name),{linkedSource:source});}catch(error){notify(error.message,true);}});
  api.onSourceChanged(change=>{if(change.sourceID!==active?.sourceID)return;banner.hidden=change.status==='current';message.textContent=change.status==='missing'?'原文件已移动或删除，当前审查结果仍保留在本次窗口中。':change.status==='unreadable'?'原文件暂时无法读取，请稍后重新导入。':'原文件内容已更新，请重新导入并检查。新内容会使用独立的保存记录。';});
  window.addEventListener('focus',()=>request({action:'checkSource'}).catch(()=>{}));
  api.onReviewMenu(action=>{if(action==='save')save().catch(error=>notify(error.message,true));else if(action==='batch')window.CitationDesktopBatch?.show();});
  window.addEventListener('beforeunload',event=>{if(dirty||saving||window.CitationDesktopBatch?.unsaved){event.preventDefault();event.returnValue='';}});
  window.CitationLocalReview=Object.freeze({beforeImport,save,capture,notify,get active(){return active?{sourceID:active.sourceID,revision:active.revision,savedAt:active.savedAt}:null;},get dirty(){return dirty;}});
  render();
})();
