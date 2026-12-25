/* A file queue with explicit Save actions, separate from the single-document workspace. */
(function(){
  'use strict';
  const api=window.electronAPI,ws=window.CitationWorkspace;
  if(!api?.reviewRequest||!ws||window.parent!==window)return;
  const request=input=>api.reviewRequest(input),clone=value=>structuredClone(value);
  let rows=[],running=false,starting=false,opening=false,saving=false,paused=false,stopped=false,controller=null,config=null,runnerReady=null;
  const dialog=document.createElement('dialog');dialog.id='desktopBatchDialog';dialog.className='desktop-batch-dialog';
  dialog.innerHTML='<header><h2>文件批量检查</h2></header><div class="desktop-batch-body"><div id="desktopBatchActions" class="desktop-batch-actions"></div><input id="desktopBatchFiles" type="file" accept=".docx,.pdf" multiple hidden><p>可在文件选择框中多选，也可将多篇论文一起拖入。检查结果先留在本次窗口中，点击保存后才写入本机。</p><progress id="desktopBatchProgress" class="desktop-batch-progress" max="1" value="0" aria-label="批量检查进度"></progress><p id="desktopBatchStatus" role="status" aria-live="polite"></p><div id="desktopBatchList" class="desktop-batch-table-wrap"></div></div>';
  document.body.append(dialog);
  function button(label,action){const node=document.createElement('button');node.type='button';node.className='workspace-btn';node.textContent=label;node.addEventListener('click',()=>Promise.resolve().then(action).catch(error=>ws.notify(error.message,true)));return node;}
  dialog.querySelector('header').append(button('关闭',()=>dialog.close()));
  const back=button('返回批量检查',show);back.id='desktopBatchReturn';back.hidden=true;back.setAttribute('aria-controls',dialog.id);back.setAttribute('aria-haspopup','dialog');
  document.getElementById('workspaceImport').after(back);
  dialog.addEventListener('close',render);
  const input=document.getElementById('desktopBatchFiles');
  const add=button('添加文件',()=>input.click()),run=button('开始检查',start),pause=button('暂停',()=>{paused=!paused;if(!paused)return start();render();}),stop=button('停止',()=>{stopped=true;controller?.abort();document.getElementById('desktopBatchFrame')?.contentWindow.CitationBatch?.cancel();render();}),saveAll=button('保存全部结果',saveResults),clear=button('清空列表',()=>{if(running||starting)return;if(rows.some(row=>row.payload&&!row.saved)&&!confirm('列表中有尚未保存的结果，是否不保存并清空？'))return;rows=[];config=null;paused=false;stopped=false;render();});
  document.getElementById('desktopBatchActions').append(add,run,pause,stop,saveAll,clear);
  input.addEventListener('change',()=>{addFiles([...input.files]).catch(error=>ws.notify(error.message,true));input.value='';});
  document.getElementById('workspaceFile').multiple=true;
  document.getElementById('workspaceImport').title='导入一个文件进入当前文档，多选文件打开批量检查窗口';
  function show(){if(!dialog.open)dialog.showModal();render();}
  async function addFiles(files){
    if(running||starting||opening||saving)throw new Error('请等待当前操作完成，或先暂停、停止本批检查。');
    if(rows.length+files.length>200)throw new Error('每批最多添加 200 个文件。');
    const known=new Set(rows.map(row=>[row.name,row.file.size,row.file.lastModified].join('|')));
    for(const file of files){const key=[file.name,file.size,file.lastModified].join('|');if(known.has(key))continue;known.add(key);rows.push({file,name:file.name,status:/\.(?:docx|pdf)$/i.test(file.name)?'queued':'failed',error:/\.(?:docx|pdf)$/i.test(file.name)?'':'仅支持 Word / PDF',saved:false});}
    show();
  }
  function runner(){
    if(!runnerReady)runnerReady=new Promise((resolve,reject)=>{const frame=document.createElement('iframe');frame.id='desktopBatchFrame';frame.hidden=true;frame.title='本地批量检查引擎';frame.onload=()=>frame.contentWindow.CitationBatch?resolve(frame.contentWindow.CitationBatch):reject(new Error('批量检查引擎加载失败。'));frame.onerror=()=>reject(new Error('批量检查引擎加载失败。'));frame.src='desktop-batch.html';dialog.append(frame);}).catch(error=>{runnerReady=null;throw error;});
    return runnerReady;
  }
  async function start(){
    if(opening)return;
    if(running){paused=false;render();return;}
    if(starting||!rows.length)return;starting=true;render();let engine;
    try{engine=await runner();if(!config)config={ruleProfile:window.CitationRuleRuntime.activeProfile,reviewOptions:window.CitationReview.snapshot()};running=true;paused=false;stopped=false;}finally{starting=false;render();}
    try{
      for(const row of rows){
        if(paused||stopped)break;if(row.status==='done'||!(/\.(docx|pdf)$/i.test(row.name)))continue;
        row.status='running';row.error='';controller=new AbortController();render();
        try{
          const bytes=new Uint8Array(await row.file.arrayBuffer());
          if(bytes.length>64*1024*1024)throw new Error('文件超过 64 MB。');
          const sourceID='sha256:'+await window.CitationAnalysis.fingerprint(bytes),loaded=await request({action:'load',sourceID});
          const basis=loaded.record||{revision:0,reviews:[]};
          const result=await engine.run({bytes,name:row.name},{...clone(config),reviewScope:sourceID,reviews:basis.reviews},controller.signal);
          if(controller.signal.aborted)throw Object.assign(new Error('检查已停止'),{name:'AbortError'});
          row.payload={sourceID,fileName:row.name,revision:basis.revision,parserVersion:window.CitationAnalysis.VERSION,ruleProfile:clone(config.ruleProfile),reviewOptions:clone(config.reviewOptions),reviews:result.reviews,results:{batch:result.snapshot}};
          row.prepared={document:result.document,reviewData:result.reviewData,ruleProfile:clone(config.ruleProfile),reviewOptions:clone(config.reviewOptions)};
          row.summary=summary(result.snapshot);row.status='done';row.saved=false;
        }catch(error){row.status=controller.signal.aborted?'stopped':'failed';row.error=error.message;}
        render();
      }
    }finally{running=false;controller=null;render();}
  }
  function summary(snapshot){const all=[...snapshot.local.fullIssues,...snapshot.local.formatIssues],open=all.filter(item=>!item.reviewStatus||item.reviewStatus==='open');return {pending:open.filter(item=>item.confidence!=='low').length,low:open.filter(item=>item.confidence==='low').length};}
  function acceptSaved(record){
    for(const row of rows){
      if(row.payload?.sourceID!==record.sourceID)continue;
      row.payload=clone({...record,fileName:row.name});row.saved=true;row.saveError='';
      // A single-document correction may invalidate the completed batch model.
      if(row.prepared){row.prepared.reviewData=null;row.prepared.ruleProfile=clone(record.ruleProfile);row.prepared.reviewOptions=clone(record.reviewOptions);}
      const result=record.results?.full||record.results?.format;
      if(result?.summary)row.summary=clone(result.summary);
    }
    render();
  }
  window.addEventListener('cr:review-saved',event=>acceptSaved(event.detail));
  async function saveRow(row){
    if(!row.payload||row.saved)return;
    if(window.CitationLocalReview?.active?.sourceID===row.payload.sourceID&&window.CitationLocalReview.dirty)throw new Error('这篇论文在当前审阅页面有未保存修改，请先保存当前审查结果，避免覆盖。');
    const result=await request({action:'save',record:row.payload});
    for(const peer of rows)if(peer.payload?.sourceID===row.payload.sourceID){peer.payload.revision=result.revision;peer.saved=true;peer.saveError='';}
    window.dispatchEvent(new CustomEvent('cr:batch-saved',{detail:{sourceID:row.payload.sourceID,...result}}));render();
  }
  async function saveResults(){
    if(running||starting)throw new Error('请等待当前检查完成或暂停后再保存。');
    if(saving)return;saving=true;render();const failures=[];
    try{
      for(const row of rows)if(row.payload&&!row.saved){
        try{await saveRow(row);}catch(error){row.saveError=error.message;failures.push(row.name+'：'+error.message);render();}
      }
      if(failures.length)ws.notify('部分结果未保存：'+failures.join('；'),true);
      else ws.notify('本批已完成的审查结果已保存到本机。');
    }finally{saving=false;render();}
  }
  async function openRow(row){
    if(running||starting||opening||saving)return;
    opening=true;render();
    try{
      const imported=await ws.importFile(row.file,{prepared:row.prepared});
      if(!imported)return;
      await ws.selectFeature('full');
      dialog.close();
    }finally{opening=false;render();}
  }
  function render(){
    const done=rows.filter(row=>row.status==='done').length,failed=rows.filter(row=>row.status==='failed').length,unsaved=rows.filter(row=>row.payload&&!row.saved).length;
    const progress=document.getElementById('desktopBatchProgress');progress.max=Math.max(1,rows.length);progress.value=done+failed;
    document.getElementById('desktopBatchStatus').textContent=rows.length?`${paused?'已暂停 · ':stopped?'已停止 · ':running?'正在检查 · ':''}${done} / ${rows.length} 篇完成 · ${failed} 篇失败 · ${unsaved} 篇未保存`:'请选择或拖入论文。';
    back.hidden=!rows.length||dialog.open;back.textContent=`返回批量检查（${rows.length} 篇）`;
    add.disabled=clear.disabled=running||starting||opening||saving;run.disabled=running||starting||opening||saving||!rows.some(row=>row.status!=='done'&&/\.(docx|pdf)$/i.test(row.name));run.textContent=done||failed?'继续检查':'开始检查';pause.disabled=opening||!running&&!paused;pause.textContent=paused?'继续':'暂停';stop.disabled=!running;saveAll.disabled=running||starting||opening||saving||!unsaved;
    const list=document.getElementById('desktopBatchList');list.replaceChildren();if(!rows.length)return;
    const table=document.createElement('table');table.className='desktop-batch-table';const head=table.createTHead().insertRow();for(const text of ['文件','进度','待处理问题','本地保存','操作']){const th=document.createElement('th');th.textContent=text;head.append(th);}const body=table.createTBody();
    const labels={queued:'等待检查',running:'正在检查',done:'已完成',failed:'失败',stopped:'已停止'};
    for(const row of rows){const tr=body.insertRow();for(const text of [row.name,labels[row.status]+(row.error?'：'+row.error:''),row.summary?row.summary.pending+' 项 · 低置信度 '+row.summary.low+' 项':'—',row.saved?'已保存':row.saveError?'保存失败：'+row.saveError:row.payload?'未保存':'—']){const td=tr.insertCell();td.textContent=text;}tr.cells[0].setAttribute('translate','no');tr.cells[1].dataset.status=row.status;const actions=tr.insertCell();if(row.payload){const save=button('保存结果',()=>saveRow(row));save.disabled=row.saved||running||starting||opening||saving;const open=button('继续审查',()=>openRow(row));open.disabled=running||starting||opening||saving;actions.append(save,open);}}
    list.append(table);
  }
  window.CitationFileDrop?.registerBatch(addFiles,()=>dialog.open);
  window.CitationDesktopBatch=Object.freeze({show,addFiles,start,saveResults,get rows(){return rows.map(({file,payload,prepared,...row})=>({...row,sourceID:payload?.sourceID}));},get unsaved(){return running||starting||saving||rows.some(row=>row.payload&&!row.saved);}});
  render();
})();
