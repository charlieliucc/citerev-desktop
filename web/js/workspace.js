(function () {
  'use strict';
  const KEY = 'cr_workspace_document_v1';
  const $ = id => document.getElementById(id);
  const input = $('workspaceInput'), file = $('workspaceFile'), message = $('workspaceMessage');
  const start = $('workspaceStart'), workspace = $('workspaceMain'), frame = $('workspaceFrame'), fileName = $('workspaceFileName');
  const startNav = $('workspaceStartNav');
  const settingsNav=$('workspaceSettingsNav'),settingsPanel=$('workspaceSettings'),settingsFrame=$('settingsFrame');
  let settingsView=null;
  async function openSettings() {
    if(!settingsNav||!settingsPanel||!settingsFrame)return;
    cancelLoading();
    await restoreReady;
    if(settingsView)return;
    settingsView={startHidden:start.hidden,workspaceHidden:workspace.hidden,active:document.body.classList.contains('workspace-active'),focus:document.activeElement,nav:[startNav,...tabs].map(node=>({node,active:node.classList.contains('active'),current:node.getAttribute('aria-current')}))};
    start.hidden=true;workspace.hidden=true;settingsPanel.hidden=false;
    document.body.classList.add('workspace-active','settings-active');
    [startNav,...tabs].forEach(node=>{node.classList.remove('active');node.removeAttribute('aria-current');});
    settingsNav.classList.add('active');settingsNav.setAttribute('aria-current','page');
    if(!settingsFrame.getAttribute('src'))settingsFrame.src='settings.html?v=20261025-consistency-name1&embed=1';
    updateHeaderAction();
  }
  function closeSettings() {
    if(!settingsView)return;
    start.hidden=settingsView.startHidden;workspace.hidden=settingsView.workspaceHidden;settingsPanel.hidden=true;
    document.body.classList.toggle('workspace-active',settingsView.active);document.body.classList.remove('settings-active');
    settingsNav.classList.remove('active');settingsNav.removeAttribute('aria-current');
    settingsView.nav.forEach(({node,active,current})=>{node.classList.toggle('active',active);if(current)node.setAttribute('aria-current',current);else node.removeAttribute('aria-current');});
    settingsView.focus?.focus();settingsView=null;
    updateHeaderAction();
  }
  settingsNav?.addEventListener('click',openSettings);
  window.addEventListener('message',event=>{
    if(!acceptsOrigin(event)||![frame.contentWindow,settingsFrame?.contentWindow].includes(event.source))return;
    if(event.data?.type==='cr:open-settings')openSettings();
    if(event.data?.type==='cr:close-settings'&&event.source===settingsFrame.contentWindow)closeSettings();
  });
  const tabs = [...document.querySelectorAll('[data-workspace-tab]')];
  const sloganLead = $('sloganLead'), sloganAccent = $('sloganAccent');
  const routes = { full: 'full-check.html', verify: 'verify.html', dist: 'distribution.html', report: 'report.html', about: 'about.html' };
  const labels = { full: '引用检查', verify: '真伪检查', dist: '分析分布', report: '一键分析', about: '关于' };
  const featureSelect=$('workspaceFeatureSelect'),homeStart=$('workspaceHomeStart');

  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow||!acceptsOrigin(event)||event.data?.type!=='cr:feature-options')return;
    const options=event.data.options||{};
    if(['medium','high'].includes(options.sensitivity))$('workspaceSensitivity').value=options.sensitivity;
    if(typeof options.includeVerification==='boolean')$('workspaceIncludeVerification').checked=options.includeVerification;
    if(['verify','report'].includes(preferredTab)){headerRunSerial++;updateHeaderAction('ready');}
  });
  let preferredTab = 'full', featureRequest = 0, frameRequest = 0, frameRunVerification = false,frameRunReport=false,headerCheckState='ready',headerRunSerial=0;
  const localized=value=>window.CitationI18n?.text(value)||value;
  function updateHeaderAction(state){
    if(state)headerCheckState=state;
    const button=$('workspaceStartBtn');
    // Home Start delegates here; feature actions and status stay in their content.
    button.hidden=true;
    button.dataset.checkState=headerCheckState;
    const source=headerCheckState==='complete'?'检查完成':headerCheckState==='working'?'正在检查…':preferredTab==='verify'?'开始查验':preferredTab==='report'?'生成报告':'重新检查';
    button.querySelector('.workspace-header-action-label').textContent=localized(source);
    button.setAttribute('aria-label',localized(source));button.title=localized(source);
    button.disabled=!!pendingImport||workspace.getAttribute('aria-busy')==='true'||headerCheckState==='working';
    $('workspaceClear').disabled=!(inputText()||doc.fullText||doc.referencesText||pendingImport);
  }
  function updatePreviewLabels(){
    if(!previewElement)return;
    for(const [selector,source]of [['.workspace-preview-label','原文预览'],['[data-preview-expand]','展开'],['[data-preview-collapse]','收起']])previewElement.querySelector(selector).textContent=localized(source);
  }
  function updateFeatureDescription(){
    const descriptions={
      full:'核对正文引用与参考文献的对应关系。',
      format:'检查参考文献的格式，不检查正文引用的对应关系。',
      verify:$('workspaceSensitivity').value==='medium'?'联网比对公开来源中的 DOI、标题与年份。':'联网比对公开来源中的作者、标题、期刊、年份、卷期、页码与 DOI。',
      dist:'统计引用频次、文献年份、来源期刊与类型分布。',
      report:$('workspaceIncludeVerification').checked?'汇总所选检查结果、引用分布与公开来源核验，生成综合报告。':'汇总所选检查结果与引用分布，生成综合报告。'
    };
    const scoped=preferredTab==='format'?'format':'full';
    const modeDescription=document.querySelector('#workspaceFeatureOptions [data-review-scope="'+scoped+'"] [data-review-description]')?.textContent;
    const description=['full','format'].includes(preferredTab)&&modeDescription?modeDescription:localized(descriptions[preferredTab]||descriptions.full);
    if($('workspaceFeatureDescription').textContent!==description)$('workspaceFeatureDescription').textContent=description;
  }
  function updateEntryPresentation(){
    const imported=!inputDirty&&['pdf','word'].includes(doc.sourceType)&&!!doc.fullText;
    const compact=!!pendingImport||!!importFeedback||imported,task=pendingImport||importFeedback;
    start.dataset.entryState=pendingImport?'importing':importFeedback?.state|| (imported?'file':'text');
    $('workspaceInputGrid').hidden=compact;
    $('workspaceDocumentSummary').hidden=!compact;
    $('workspaceCancelImport').hidden=!pendingImport;
    $('workspaceRetryImport').hidden=!importFeedback||!retryImport;
    $('workspaceDismissImport').hidden=!importFeedback;
    $('workspaceReplaceFile').hidden=!!pendingImport;
    $('workspaceRemoveFile').hidden=!!task;
    const progress=$('workspaceImportProgress');progress.hidden=!pendingImport;
    if(pendingImport?.total){progress.max=pendingImport.total;progress.value=pendingImport.page||0;}
    else progress.removeAttribute('value');
    const error=$('workspaceImportError');error.hidden=!importFeedback?.error;error.textContent=importFeedback?.error?localized('导入失败：')+localized(importFeedback.error):'';
    for(const [id,source] of [
      ['workspaceEntryTitle',pendingImport?'正在导入文档':importFeedback?.error?'文档导入失败':importFeedback?'已取消导入':imported?'文档已就绪':'先导入或粘贴文档'],
      ['workspaceEntryDescription',importFeedback?'可重试或选择其他文档。':compact?'选择本次要运行的检查，准备好后即可开始。':'准备文档，并选择本次要运行的检查。文件仅在本机处理。']
    ]){const node=$(id);node.textContent=localized(source);node.setAttribute('data-i18n-source','');}
    if(compact){
      $('workspaceSummaryName').textContent=task?.name||doc.fileName;
      const kind=(task?task.isPdf:doc.sourceType==='pdf')?'PDF':'Word';
      $('workspaceSummaryMeta').textContent=pendingImport?localized(pendingImport.stage)+(pendingImport.total?' · '+pendingImport.page+' / '+pendingImport.total+' '+localized('页'):''):importFeedback?localized(importFeedback.error?'原文未更改，可重新导入。':'已停止导入，可重新尝试。'):[kind,doc.pageCount?doc.pageCount+' '+localized('页'):'',localized('已在本机解析')].filter(Boolean).join(' · ');
    }
  }
  function updateStartChoice(){
    updateEntryPresentation();
    updatePreviewLabels();
    updateHeaderAction();
    updateFeatureDescription();
    document.querySelectorAll('[data-home-features]').forEach(node=>{node.hidden=!node.dataset.homeFeatures.split(' ').includes(preferredTab);if(node.hidden)node.querySelectorAll('details[open]').forEach(panel=>{panel.open=false;});});
    $('workspaceFeatureOptions').hidden=preferredTab==='dist'||preferredTab==='about';
    const hasContent=!!(inputText()||doc.fullText||doc.referencesText);
    if(featureSelect&&preferredTab!=='about')featureSelect.value=preferredTab;
    if(homeStart){
      // The entry button keeps a fixed label; the selected check type is only shown in the selector.
      homeStart.textContent=window.CitationI18n?.text('开始')||'开始';
      homeStart.setAttribute('data-i18n-source','');
      homeStart.disabled=!!pendingImport||!!importFeedback||!hasContent||(['full','report'].includes(preferredTab)&&window.CitationReview.anyEnabled?.()===false)||workspace.getAttribute('aria-busy')==='true';
    }
    if($('workspaceHomeClear'))$('workspaceHomeClear').hidden=!hasContent;
    const status=$('workspaceEntryStatus');
    if(status){
      const source=pendingImport?'正在本机解析，请稍候…':importFeedback?'可重试或选择其他文档。':hasContent?'文档已就绪，可以开始检查':'导入文档或粘贴文本后即可开始';
      const text=window.CitationI18n?.text(source)||source;
      if(status.textContent!==text)status.textContent=text;
      status.setAttribute('data-i18n-source','');
    }
  }
  const loading = $('workspaceLoading');
  function showLoading(title, detail) {
    window.CitationNotice.hide(message);
    $('workspaceLoadingTitle').textContent = title;
    $('workspaceLoadingDetail').textContent = detail;
    loading.hidden = false;
    workspace.setAttribute('aria-busy', 'true');
    $('workspaceStartBtn').disabled = true;
    updateHeaderAction('working');
    if(homeStart)homeStart.disabled=true;
  }
  function hideLoading() {
    loading.hidden = true;
    workspace.removeAttribute('aria-busy');
    updateHeaderAction(headerCheckState==='working'?'ready':undefined);
    if(homeStart)homeStart.disabled=!!pendingImport||!!importFeedback||!(inputText()||doc.fullText||doc.referencesText)||(['full','report'].includes(preferredTab)&&window.CitationReview.anyEnabled?.()===false);
  }
  function cancelLoading() { featureRequest++; frameRequest++; hideLoading(); }
  const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || !acceptsOrigin(event) || event.data?.type !== 'cr:workspace-activity' || event.data.request !== String(frameRequest)) return;
    if (event.data.phase === 'working' && preferredTab !== 'verify') showLoading('正在' + labels[preferredTab] + '…', event.data.detail);
    else {
      hideLoading();
      if (event.data.error) setMessage(event.data.error, true);
      else if(['full','format','dist'].includes(preferredTab))updateHeaderAction('complete');
    }
  });
  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow||!acceptsOrigin(event)||event.data?.type!=='cr:workspace-check-state'||event.data.request!==String(frameRequest))return;
    if(['ready','working','complete'].includes(event.data.state))updateHeaderAction(event.data.state);
  });
  const slogans = [
    { lead: '交稿前，先用', accent: '引用审查' },
    { lead: '查全文·查格式·查真伪·查分布，', accent: '一键出报告' }
  ];
  let sloganTimer;
  function startSloganTyping() {
    if (!sloganLead || !sloganAccent) return;
    clearTimeout(sloganTimer);
    // Translate complete messages before slicing; partial text cannot be localized reliably.
    const items = slogans.map(item => ({
      lead: (window.CitationI18n?.text(item.lead) ?? item.lead) + (window.CitationI18n?.locale === 'en-US' ? ' ' : ''),
      accent: window.CitationI18n?.text(item.accent) ?? item.accent
    }));
    sloganLead.textContent = '';
    sloganAccent.textContent = '';
    if (sloganLead.closest('.workspace-start-heading') || matchMedia('(prefers-reduced-motion: reduce)').matches) { sloganLead.textContent = items[0].lead; sloganAccent.textContent = items[0].accent; return; }
    let phrase = 0, position = 0;
    const tick = () => {
      const item = items[phrase], full = item.lead + item.accent;
      position += 1;
      const shown = full.slice(0, position);
      sloganLead.textContent = shown.slice(0, item.lead.length);
      sloganAccent.textContent = shown.slice(item.lead.length);
      if (position >= full.length) {
        sloganTimer = setTimeout(() => {
          sloganLead.textContent = '';
          sloganAccent.textContent = '';
          phrase = (phrase + 1) % items.length;
          position = 0;
          sloganTimer = setTimeout(tick, 500);
        }, 4000);
      } else sloganTimer = setTimeout(tick, 92);
    };
    sloganTimer = setTimeout(tick, 320);
  }
  const engineReady = window.CitationReportEngine?.parseDocx ? Promise.resolve() : new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = 'js/report-engine.js?v=20261019-review-session1'; script.onload = resolve; script.onerror = () => reject(new Error('Word 解析模块加载失败')); document.head.appendChild(script); });
  let doc = { fileName: '', sourceType: 'paste', fullText: '', fullHtml: '', bodyText: '', referencesText: '', referencesHtml: '', bodyBlocks: [], referenceBlocks: [], hasPageInfo: false, pdfBytes: null, docxBytes: null, docxToken: null, pageCount: 0, pageLabels: null };
  let framePdfSent = false, documentRevision = 0, inputDirty = false, sourceRestoreMissing = false, completedReview=null;
  let importAbort=null,previewViewer=null,previewElement=null,pendingImport=null,importFeedback=null,retryImport=null,importTask=null;
  function cancelImport(){
    const task=importTask;importTask=null;
    importAbort?.abort();importAbort=null;pendingImport=null;importFeedback=null;retryImport=null;window.CitationAnalysis?.cancel('workspace-import');previewViewer?.destroy?.();previewViewer?.clear?.();previewViewer=null;previewElement?.remove();previewElement=null;
    if(task?.rollback&&!task.rolledBack){task.rolledBack=true;task.rollbackPromise=Promise.resolve(task.rollback());}
  }
  function importProgress(stage,page=pendingImport?.page||0,total=pendingImport?.total||0){if(!pendingImport)return;Object.assign(pendingImport,{stage,page,total});updateEntryPresentation();}
  async function stopImport(showFeedback=true){
    const task=importTask;if(!task)return;
    const retry=retryImport,info=pendingImport&&{...pendingImport};documentRevision++;cancelImport();
    await task.rollbackPromise;
    // A replacement import may have started while the desktop rollback awaited I/O.
    if(importTask)return;
    if(showFeedback){retryImport=retry;importFeedback={...info,state:'cancelled'};}
    updateStartChoice();window.CitationNotice.hide(message);
    if(showFeedback)$('workspaceRetryImport').focus({preventScroll:true});
  }
  async function previewSource(file,isPdf,signal){
    if(signal?.aborted)return;
    const details=document.createElement('details'),summary=document.createElement('summary'),container=document.createElement('div');
    details.className='workspace-import-preview';container.className='workspace-preview-content';summary.setAttribute('data-i18n-source','');
    summary.innerHTML='<svg class="workspace-preview-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><span class="workspace-preview-label"></span><span class="workspace-preview-action"><span data-preview-expand></span><span data-preview-collapse></span></span><svg class="workspace-preview-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>';
    details.append(summary,container);const card=input.closest('.workspace-entry-card')||input.parentElement;card.insertBefore(details,card.querySelector('.workspace-entry-footer'));previewElement=details;updatePreviewLabels();
    let loaded=false;
    details.addEventListener('toggle',async()=>{
      if(!details.open||loaded||signal?.aborted)return;
      loaded=true;container.textContent=localized('正在加载原文…');
      try{
        const bytes=new Uint8Array(await file.arrayBuffer());if(signal?.aborted||previewElement!==details)return;
        container.replaceChildren();
        const viewer=isPdf?window.CitationPdfImporter.createViewer(container):window.CitationDocxViewer?.create(container,{showOutline:false});
        if(!viewer)throw new Error('Preview unavailable');
        previewViewer=viewer;await viewer.load(bytes);
      }catch(_){if(previewElement===details){container.textContent=localized('原文预览暂不可用，请重新展开重试。');loaded=false;}}
    });
    details.open=true;
  }
  let restoreReady;
  function forgetSource() { const id=doc.sourceFileID; doc.sourceFileID=null; if(id)window.CitationWorkspaceSourceStore.forget(id).catch(()=>{}); }
  function save() { try { const { pdfBytes, docxBytes, partitionLines, partitionParagraphs, pdfDocumentRetained, ...persisted } = doc; sessionStorage.setItem(KEY, JSON.stringify(persisted)); } catch (_) {} window.dispatchEvent(new CustomEvent('cr:workspace-change')); }
  async function load() {
    let stale=false;
    try {
      const x = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (x && typeof x === 'object') {
        // File identity is stamped by the analysis coordinator, which can
        // change independently of the lexical definitions.
        const current=window.CitationAnalysis?.VERSION||window.CitationTokens?.VERSION;
        // Parsed blocks from an older parser must not survive a parser upgrade.
        if(x.parserVersion&&current&&x.parserVersion!==current){stale=true;sessionStorage.removeItem(KEY);}
        else {doc = Object.assign(doc, x);delete doc.pdfDocumentRetained;}
      }
    } catch (_) {}
    if(stale) doc=Object.assign(doc,{sourceType:'paste',fullText:'',fullHtml:'',bodyText:'',referencesText:'',referencesHtml:'',bodyBlocks:[],referenceBlocks:[],sectionBounds:null,documentStructure:null,nativeOutline:null,parserVersion:null,pdfBytes:null,docxBytes:null,sourceFileID:null,hasPageInfo:false,pageCount:0,pageLabels:null});
    if(!['pdf','word'].includes(doc.sourceType))return;
    const version=documentRevision;
    let source;
    try { source=await window.CitationWorkspaceSourceStore.restore(doc.sourceFileID); } catch (_) {}
    if(version!==documentRevision)return;
    if(source && source.fileName===doc.fileName && source.sourceType===doc.sourceType) {
      doc.pdfBytes=source.pdfBytes||null;doc.docxBytes=source.docxBytes||null;doc.partitionLines=source.partitionLines;doc.partitionParagraphs=source.partitionParagraphs;
    }
    sourceRestoreMissing=doc.sourceType==='pdf'?!doc.pdfBytes:!doc.docxBytes;
  }
  function splitText(text) { const s = window.CitationReferenceSplitter?.splitDocumentSections(text) || { found: false, body: text, references: '' }; return { bodyText: s.body, referencesText: s.references.trim() }; }
  function setMessage(text, error = false, duration = error ? 10000 : 5000) {
    window.CitationNotice.show(message, text, { kind: error ? 'err' : 'ok', duration });
  }
  function inputText() { return (input.innerText || input.textContent || '').replace(/\u00a0/g, ' ').trim(); }
  function safePasteHtml(html) { return window.CitationRichText.sanitize(html); }
  function referenceHtmlFromFull(html) {
    if (!html) return '';
    const blocks = window.CitationRichText.lines(html);
    const bounds = window.CitationReferenceSplitter?.findDocumentSectionBounds(blocks, el => el.textContent);
    const referenceOnly=!window.CitationReferenceSplitter?.splitDocumentSections(blocks.map(el=>el.textContent).join('\n')).body;
    const selected=bounds?.found?(bounds.referenceRegions||[bounds]).flatMap(r=>blocks.slice(r.referenceStart,r.referenceEnd).filter((_,i)=>!r.excludedHeadings?.includes(r.referenceStart+i))):referenceOnly?blocks:[];
    return selected.map(el=>el.outerHTML).join('');
  }
  function setStartActive(active) { startNav.classList.toggle('active', active); if (active) startNav.setAttribute('aria-current', 'page'); else startNav.removeAttribute('aria-current'); }
  function updateDocumentTitle(liveText) {
    const manual=liveText!==undefined||doc.sourceType==='paste'||!doc.fileName;
    const title=manual?String(liveText??doc.fullText??doc.referencesText??'').replace(/\s+/gu,' ').trim():doc.fileName;
    fileName.replaceChildren();fileName.hidden=!title;fileName.dataset.source=manual?'input':'file';
    if(!title){fileName.removeAttribute('title');return;}
    fileName.innerHTML='<svg class="workspace-file-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>';
    const name=document.createElement('span');name.className='workspace-file-label';
    const extension=manual?'':title.match(/\.[a-z0-9]+$/iu)?.[0]||'';
    if(extension&&title.length>extension.length){
      name.classList.add('has-extension');
      const stem=document.createElement('span');stem.className='workspace-file-stem';stem.textContent=title.slice(0,-extension.length);
      const suffix=document.createElement('span');suffix.className='workspace-file-extension';suffix.textContent=extension;
      name.append(stem,suffix);
    }else name.textContent=title;
    fileName.appendChild(name);
    // Existing flex sizing and text-overflow fit the actual available width.
    // Keep the complete input here so resizing can reveal more text naturally.
    if(manual)fileName.removeAttribute('title');else fileName.title=title;
  }
  function updateStart(forceStart) {
    const showStart=!!forceStart||!doc.fullText;
    if(showStart){const text=doc.fullText||doc.referencesText||'';input.innerHTML=(doc.fullHtml?safePasteHtml(doc.fullHtml):'')||(text?text.split(/\n/).map(x=>'<div>'+x.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</div>').join(''):'');}
    updateDocumentTitle();start.hidden=!showStart;workspace.hidden=showStart;
    document.body.classList.toggle('workspace-active',!showStart);setStartActive(showStart);
    if(showStart){inputDirty=false;tabs.forEach(t=>{t.classList.remove('active');t.removeAttribute('aria-current');});}
    updateStartChoice();
    if(showStart&&!pendingImport&&!importFeedback&&!inputDirty&&!previewElement&&['pdf','word'].includes(doc.sourceType)){
      const bytes=doc.sourceType==='pdf'?doc.pdfBytes:doc.docxBytes;
      if(bytes)previewSource(new File([bytes],doc.fileName),doc.sourceType==='pdf');
    }
  }
  const targetOrigin = () => location.protocol === 'file:' ? '*' : location.origin;
  const acceptsOrigin = e => location.protocol === 'file:' ? true : e.origin === location.origin;
  function send() {
    if (!frame.contentWindow) return;
    let appliedDirectly = false;
    const currentDocument = { ...doc, workspaceRevision: documentRevision, runVerification: frameRunVerification,runReport:frameRunReport,
      featureOptions:{sensitivity:$('workspaceSensitivity').value,includeVerification:$('workspaceIncludeVerification').checked},
      ...(completedReview?.sourceID&&completedReview.sourceID===doc.sourceID?{completedReview:completedReview.data}:{}) };
    const directPayload = doc.pdfBytes && framePdfSent ? { ...currentDocument, pdfBytes: null, pdfDocumentRetained: true } : currentDocument;
    try { if (frame.contentWindow.CitationWorkspaceBridge?.apply) { frame.contentWindow.CitationWorkspaceBridge.apply(directPayload); appliedDirectly = true; } } catch (_) {}
    const omitPdf = doc.pdfBytes && (appliedDirectly || framePdfSent);
    const payload = omitPdf ? { ...currentDocument, pdfBytes: null, pdfDocumentRetained: true } : currentDocument;
    frame.contentWindow.postMessage({ type: 'cr:document', document: payload }, targetOrigin());
    if (doc.pdfBytes) framePdfSent = true;
    frameRunVerification = false;
    frameRunReport=false;
  }
  function markFrameEmbedded() {
    try {
      const cd = frame.contentDocument;
      if (!cd) return;
      cd.documentElement.dataset.workspaceEmbedded = 'true';
    } catch (_) {}
  }
  function syncFrame() { markFrameEmbedded(); send(); setTimeout(send, 100); setTimeout(send, 400); }
  async function selectFeature(key, runVerification = false) {
    if(pendingImport&&key!=='about'){setMessage(localized('正在本机解析，请稍候…'),false,0);return;}
    const request = ++featureRequest;
    const selected = key==='format'?'full':routes[key] ? key : 'full';
    if(key==='format')window.CitationReview.useLegacyFormat();
    if (selected === 'verify') hideLoading();
    else showLoading('正在准备' + labels[selected] + '…', '正在加载文档，请稍候');
    await nextPaint();
    try {
      await restoreReady;
      if (request !== featureRequest) return;
      if (selected === 'about') { start.hidden = true; workspace.hidden = false; document.body.classList.add('workspace-active'); openTab('about'); return; }
      await window.CitationRuleRuntime?.ready;
      if (request !== featureRequest) return;
      preferredTab = selected;
      updateStartChoice();
      const pasted = inputText();
      if (pasted && (!doc.fullText || inputDirty)) return setDocument(pasted, { sourceType: 'paste' }, runVerification);
      if (doc.fullText) { updateStart(false); openTab(preferredTab, runVerification); }
      else { hideLoading();updateStart(true); }
    } catch (error) {
      if (request === featureRequest) { hideLoading(); setMessage('页面准备失败：' + (error.message || error), true); }
    }
  }
  function openTab(key, runVerification = false) { headerRunSerial++;if(previewElement){previewViewer?.destroy?.();previewViewer?.clear?.();previewViewer=null;previewElement.remove();previewElement=null;} preferredTab = routes[key] ? key : 'full'; framePdfSent = false; frameRunVerification = preferredTab === 'verify' && runVerification;frameRunReport=preferredTab==='report'&&runVerification;updateHeaderAction('ready'); setStartActive(false); tabs.forEach(t => { const active = t.dataset.workspaceTab === preferredTab; t.classList.toggle('active', active); if (active) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); }); if (preferredTab === 'verify') hideLoading(); else showLoading('正在准备' + labels[preferredTab] + '…', '正在加载功能页面…'); frame.src = routes[preferredTab] + '?v=20261027-figure-outline3&embed=1&workspaceRequest=' + (++frameRequest); }
  function setDocument(text, meta, runVerification = false) { cancelImport(); forgetSource(); sourceRestoreMissing=false; documentRevision++; inputDirty = false; const parts = splitText(text),fullHtml=safePasteHtml(input.innerHTML),referencesHtml=referenceHtmlFromFull(fullHtml),referenceBlocks=window.CitationRichText.referenceBlocks(referencesHtml); doc = Object.assign(doc, { ...parts, fullText: text.trim(), fullHtml, referencesHtml, sourceType: meta?.sourceType || 'paste',sourceID:null,textFingerprint:null,parserVersion:null,sectionBounds:null,documentStructure:null,nativeOutline:null, fileName: meta?.fileName || '', bodyBlocks: [], referenceBlocks, hasPageInfo: false, pdfBytes: null, docxBytes: null, docxToken: null, pageCount: 0, pageLabels: null }); save(); updateStart(); openTab(preferredTab, runVerification); }
  async function importFile(provided,options={}) {
    const f=provided instanceof File?provided:file.files?.[0];if(!f)return;
    if(importTask)await stopImport(false);
    const prepared=options.prepared?.document?.sourceID&&options.prepared.document.parserVersion===window.CitationAnalysis?.VERSION?options.prepared:null;
    let rollback;
    if(!options.managed)try{rollback=await window.CitationLocalReview?.beforeImport(f,prepared,options.linkedSource);}catch(error){setMessage(error.message,true);return;}
    cancelLoading();cancelImport();const controller=new AbortController();importAbort=controller;
    const task={rollback,rolledBack:false};importTask=task;retryImport={file:f,options};
    const revision=++documentRevision;
    await restoreReady;
    closeSettings();
    await window.CitationRuleRuntime?.ready;
    if(controller.signal.aborted||revision!==documentRevision)return;
    const isPdf = /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
    pendingImport={name:f.name,isPdf,stage:'正在本地读取文档…'};
    start.hidden=false;workspace.hidden=true;document.body.classList.remove('workspace-active');setStartActive(true);
    tabs.forEach(tab=>{tab.classList.remove('active');tab.removeAttribute('aria-current');});updateStartChoice();
    window.CitationNotice.hide(message);
    try {
      await nextPaint();
      if(controller.signal.aborted||revision!==documentRevision)return;
      if(!prepared)await previewSource(f,isPdf,controller.signal).catch(()=>{if(!controller.signal.aborted)setMessage('原文预览暂不可用，正在继续本地解析…',false,0);});
      if(controller.signal.aborted||revision!==documentRevision)return;
      importProgress(isPdf?'正在本地解析 PDF…':'正在本地解析 Word…');
      let result;
      if(prepared){
        result=structuredClone(prepared.document);
        if(isPdf)result.pdfBytes=new Uint8Array(await f.arrayBuffer());
      } else if (isPdf) {
        if (!window.CitationPdfImporter?.parse) throw new Error('PDF 解析模块未加载');
        const parse=()=>window.CitationPdfImporter.parse(f, (page, total) => {if(!controller.signal.aborted&&importTask===task)importProgress('正在本地解析 PDF…',page,total);},{signal:controller.signal,scope:'workspace-import'});
        result = window.CitationAnalysis?await window.CitationAnalysis.parseFile(f,parse,{signal:controller.signal}):await parse();
      } else {
        await engineReady;
        if (!window.CitationReportEngine?.parseDocx) throw new Error('Word 解析模块未加载');
        const parse=()=>window.CitationReportEngine.parseDocx(f);
        result = window.CitationAnalysis?await window.CitationAnalysis.parseFile(f,parse,{signal:controller.signal}):await parse();
      }
      if(controller.signal.aborted||revision!==documentRevision)return;
      importProgress('正在准备原文与检查内容…');
      sourceRestoreMissing=false;
      const nextDocument = Object.assign({},doc, {
        fileName: f.name,
        sourceFileID:null,sourceID:result.sourceID||null,textFingerprint:result.textFingerprint||null,parserVersion:result.parserVersion||null,sectionBounds:result.sectionBounds||null,documentStructure:result.documentStructure||result.sectionBounds?.structure||null,nativeOutline:result.nativeOutline||null,partitionLines:result.partitionLines,partitionParagraphs:result.partitionParagraphs,partitionFormat:result.partitionFormat,
        sourceType: isPdf ? 'pdf' : 'word',
        fullText: result.text || '',
        fullHtml: '',
        bodyText: result.body || '',
        referencesText: result.references || '',
        bodyBlocks: result.bodyBlocks || [],
        referenceBlocks: result.referenceBlocks || [],
        referencesHtml: '',
        hasPageInfo: !!result.hasPageInfo,
        pdfBytes: result.pdfBytes || null,
        docxBytes: isPdf ? null : new Uint8Array(await f.arrayBuffer()),
        docxToken: isPdf ? null : String(Date.now()) + ':' + f.name,
        pageCount: result.pageCount || 0,
        pageLabels: result.pageLabels || null,
        styleInfoAvailable: result.styleInfoAvailable !== false
      });
      let sourceCacheWarning='';
      try { nextDocument.sourceFileID=await window.CitationWorkspaceSourceStore.retain({fileName:nextDocument.fileName,sourceType:nextDocument.sourceType,pdfBytes:nextDocument.pdfBytes,docxBytes:nextDocument.docxBytes,partitionLines:nextDocument.partitionLines,partitionParagraphs:nextDocument.partitionParagraphs}); }
      catch (_) { sourceCacheWarning='；浏览器无法暂存原文，刷新后需重新导入'; }
      if(controller.signal.aborted||revision!==documentRevision){if(nextDocument.sourceFileID)window.CitationWorkspaceSourceStore.forget(nextDocument.sourceFileID).catch(()=>{});return;}
      forgetSource();doc=nextDocument;completedReview=prepared?.reviewData?{sourceID:doc.sourceID,data:structuredClone(prepared.reviewData)}:null;
      pendingImport=null;importFeedback=null;retryImport=null;importTask=null;
      save();
      updateStart(true);
      setMessage('已导入，点击「开始」进入' + labels[preferredTab] + '。' + sourceCacheWarning, !!sourceCacheWarning);
      window.dispatchEvent(new CustomEvent('cr:workspace-imported',{detail:{file:f,managed:!!options.managed}}));
      return structuredClone(doc);
    } catch (e) {
      if(controller.signal.aborted||revision!==documentRevision)return;
      if(task.rollback&&!task.rolledBack){task.rolledBack=true;await task.rollback();}
      if(controller.signal.aborted||revision!==documentRevision)return;
      cancelImport();importTask=null;retryImport={file:f,options};importFeedback={name:f.name,isPdf,state:'error',error:String(e.message||e)};
      if(inputDirty)updateStartChoice();else updateStart(true);
      $('workspaceRetryImport').focus({preventScroll:true});
      if(options.managed)throw e;
    } finally { if(revision===documentRevision)file.value = ''; }
  }
  featureSelect?.addEventListener('change',()=>{preferredTab=featureSelect.value;updateStartChoice();});
  ['workspaceSensitivity','workspaceIncludeVerification'].forEach(id=>$(id).addEventListener('change',updateFeatureDescription));
  window.addEventListener('cr:review-change',updateStartChoice);
  window.addEventListener('cr:rule-ready',updateFeatureDescription);
  document.addEventListener('DOMContentLoaded',updateFeatureDescription,{once:true});
  const startBtn = $('workspaceStartBtn');
  if (startBtn) startBtn.addEventListener('click',async()=>{
    if(['full','report'].includes(preferredTab)&&window.CitationReview.anyEnabled?.()===false){setMessage('请选择至少一项检查。');return;}
    const pasted=inputText();if(!doc.fullText&&!(pasted||doc.referencesText)){setMessage('请先粘贴论文全文或参考文献，或导入 Word / PDF 文档。');return;}
    if(start.hidden&&headerCheckState==='complete'){setMessage('检查已完成；修改内容或设置后可重新检查。');return;}
    const page=preferredTab==='verify'?frame.contentWindow?.CitationVerifierPage:preferredTab==='report'?frame.contentWindow?.CitationReportPage:null;
    if(start.hidden&&!inputDirty&&page?.run){
      const serial=++headerRunSerial;updateHeaderAction('working');try{await page.run();if(serial===headerRunSerial)updateHeaderAction(preferredTab==='report'&&!page.getReportSnapshot?.()?'ready':'complete');}catch(error){if(serial===headerRunSerial){updateHeaderAction('ready');setMessage(error.message||String(error),true);}}return;
    }
    selectFeature(preferredTab,true);
  });
  homeStart?.addEventListener('click',()=>startBtn.click());
  $('workspaceHomeImport')?.addEventListener('click',()=>file.click());
  $('workspaceReplaceFile')?.addEventListener('click',()=>file.click());
  $('workspaceCancelImport')?.addEventListener('click',()=>stopImport());
  $('workspaceRetryImport')?.addEventListener('click',()=>{if(retryImport)importFile(retryImport.file,retryImport.options).catch(error=>setMessage(error.message,true));});
  $('workspaceDismissImport')?.addEventListener('click',()=>{importFeedback=null;retryImport=null;updateStartChoice();(doc.fullText?homeStart:$('workspaceHomeImport')).focus({preventScroll:true});});
  $('workspaceRemoveFile')?.addEventListener('click',()=>$('workspaceClear').click());
  $('workspaceHomeClear')?.addEventListener('click',()=>$('workspaceClear').click());
  startNav.addEventListener('click', () => {if(!start.hidden&&!settingsView)return;cancelLoading();closeSettings();updateStart(true);});
  $('workspaceImport').addEventListener('click', () => file.click()); file.addEventListener('change',event=>{
    if(file.files?.length>1&&window.CitationDesktopBatch){window.CitationDesktopBatch.addFiles([...file.files]).catch(error=>setMessage(error.message,true));file.value='';return;}
    importFile(event);
  });
  window.CitationFileDrop?.register(file, importFile);
  window.CitationRichText?.bind(input);
  input.addEventListener('input', () => { cancelImport();documentRevision++;inputDirty = true;updateDocumentTitle(inputText());updateStartChoice(); });
  $('workspaceClear').addEventListener('click', async () => {try{await window.CitationLocalReview?.beforeImport();}catch(error){setMessage(error.message,true);return;}cancelLoading();cancelImport();closeSettings();forgetSource(); sourceRestoreMissing=false; completedReview=null;inputDirty=false;framePdfSent=false;frameRunVerification=false;frameRunReport=false;documentRevision++; frame.src='about:blank'; doc = { fileName: '', sourceType: 'paste', fullText: '', fullHtml: '', bodyText: '', referencesText: '', referencesHtml: '', bodyBlocks: [], referenceBlocks: [], hasPageInfo: false, pdfBytes: null, docxBytes: null, docxToken: null, pageCount: 0, pageLabels: null }; try { sessionStorage.removeItem(KEY); } catch (_) {} input.innerHTML='';file.value=''; updateStart(true);input.focus(); setMessage('已清空当前文档。'); });
  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow||!acceptsOrigin(event))return;
    if(event.data?.type==='cr:workspace-home')startNav.click();
    if(event.data?.type==='cr:workspace-clear-home')$('workspaceClear').click();
  });
  tabs.forEach(t => t.addEventListener('click', () => {closeSettings();selectFeature(t.dataset.workspaceTab);})); frame.addEventListener('load', () => { if (preferredTab === 'about') hideLoading(); else syncFrame(); });
  frame.addEventListener('error', () => { hideLoading(); setMessage('功能页面加载失败，请重新点击开始。', true); });
  window.addEventListener('message', e => { if (e.source !== frame.contentWindow || !acceptsOrigin(e) || !e.data) return; if (e.data.type === 'cr:request-document') send(); if (e.data.type === 'cr:document-update' && e.data.document) { const update = e.data.document; const changed = ('bodyText' in update && update.bodyText !== doc.bodyText) || ('referencesText' in update && update.referencesText !== doc.referencesText) || ('fullText' in update && update.fullText !== doc.fullText); doc = Object.assign(doc, update); if ('fullText' in update && !('referencesText' in update)) Object.assign(doc, splitText(doc.fullText)); else if (!('fullText' in update)) doc.fullText = [doc.bodyText, doc.referencesText].filter(Boolean).join('\n\nReferences\n'); doc.fullHtml = ''; if (changed && ['word', 'pdf'].includes(doc.sourceType)) { forgetSource(); doc.sourceType = 'paste';doc.sourceID=null;doc.textFingerprint=null; doc.pdfBytes = null; doc.docxBytes = null; doc.docxToken = null; doc.bodyBlocks = []; doc.referenceBlocks = []; doc.hasPageInfo = false; doc.pageCount = 0; doc.pageLabels = null; } documentRevision++; save(); updateStart(); } });
  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow||!acceptsOrigin(event)||event.data?.type!=='cr:document-partition')return;
    const partition=event.data.document;if(!doc.sourceID||partition?.sourceID!==doc.sourceID||!partition.sectionBounds)return;
    Object.assign(doc,partition,{bodyText:partition.body||'',referencesText:partition.references||'',fullText:partition.text||doc.fullText});delete doc.pdfDocumentRetained;documentRevision++;save();
  });
  window.addEventListener('pagehide',()=>{cancelImport();window.CitationAnalysis?.cancelAll();});
  Promise.resolve(window.CitationI18n?.ready).then(() => {
    startSloganTyping();
    window.addEventListener('cr:locale-change', startSloganTyping);
    window.addEventListener('cr:locale-change',updateStartChoice);
  });
  restoreReady=load().then(()=>{
    updateStart(sourceRestoreMissing);
    if(sourceRestoreMissing)setMessage('原文文件未能恢复，请重新导入 '+doc.fileName+' 以查看原版式；提取文本仍已保留。',true);
    else if(doc.fullText)openTab('full');
  });
  // Desktop persistence uses this document boundary; parsers and feature pages stay shared.
  window.CitationWorkspace=Object.freeze({ready:()=>restoreReady,importFile,selectFeature,
    async peek(){await restoreReady;return structuredClone(doc);},
    async snapshot(){await restoreReady;if(inputDirty||!doc.fullText&&inputText())setDocument(inputText(),{sourceType:'paste'});return structuredClone(doc);},
    async restoreText(data){await restoreReady;cancelLoading();cancelImport();closeSettings();forgetSource();documentRevision++;doc={fullText:String(data.fullText||''),fileName:String(data.fileName||''),...splitText(String(data.fullText||'')),sourceType:'paste',fullHtml:safePasteHtml(data.fullHtml),referencesHtml:safePasteHtml(data.referencesHtml),bodyBlocks:[],referenceBlocks:window.CitationRichText.referenceBlocks(safePasteHtml(data.referencesHtml)),pdfBytes:null,docxBytes:null,sourceFileID:null,sourceID:null,textFingerprint:null,sectionBounds:null,documentStructure:null,nativeOutline:null,hasPageInfo:false,pageCount:0,pageLabels:null};inputDirty=false;save();updateStart(true);},
    notify:setMessage
  });
})();
