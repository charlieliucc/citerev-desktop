// ==================================================================
  // 富文本编辑器 / 斜体检测（参考文献）
  // ==================================================================
  const editor = document.getElementById('editor');
  let documentGeneration=0,importController=null,currentDocumentIdentity=null;
  let latestReviewCheck=Promise.resolve(),exportCheckSerial=-1,completedReview=null,lastFormatSummary=null;
  let citationReader=null,referenceBacklinks=null;
  const readingHistory=[];
  let reviewResultsState='empty',resultScopes=['basic'];
  const pausedResultControls=new WeakSet();
  function updateResultControls(){
    const panel=document.getElementById('commentsPanel');if(!panel)return;
    panel.dataset.resultsState=reviewResultsState;
    const paused=reviewResultsState!=='current';
    for(const control of panel.querySelectorAll('.cm-actions button,.cm-basis,.review-note textarea,#reviewSessionPanel button')){
      if(paused&&!control.disabled){pausedResultControls.add(control);control.disabled=true;}
      else if(!paused&&pausedResultControls.has(control)){control.disabled=false;pausedResultControls.delete(control);}
    }
    for(const menu of panel.querySelectorAll('.cm-more')){menu.inert=paused;if(paused)menu.open=false;}
    let notice=document.getElementById('reviewResultsNotice');
    if(!notice){notice=document.createElement('div');notice.id='reviewResultsNotice';notice.className='review-results-notice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');panel.querySelector('.cm-header').after(notice);}
    const hasPrevious=Boolean(panel.querySelector('.cm-card,.cm-empty'));
    const messages={stale:'上次检查结果 · 设置已更改，请重新检查后处理批注。',working:'正在更新结果，完成后可继续处理批注。',error:'检查未完成 · 下方保留上次结果，请重试。'};
    notice.hidden=!hasPrevious||!messages[reviewResultsState];
    notice.textContent=window.CitationI18n?.text(messages[reviewResultsState]||'')||messages[reviewResultsState]||'';
  }
  function setResultState(state){reviewResultsState=state;if(state!=='current')window.CitationDecisionBasis?.close(false);updateResultControls();}
  window.addEventListener('cr:locale-change',updateResultControls);
  function analysisStatus(text,adjustments=false){
    let status=document.getElementById('localAnalysisStatus');
    if(!status){status=document.createElement('div');status.id='localAnalysisStatus';status.className='local-analysis-status';status.setAttribute('role','status');document.getElementById('docView')?.prepend(status);}
    const system=document.querySelector('.review-detail-header [data-review-system]')||status.querySelector('[data-review-system]');
    const complete=/^(本地识别完成|格式检查完成) · /.test(text||'');
    const attention=complete&&/尚未确认|尚未识别/.test(text);
    status.dataset.phase=attention?'attention':complete?'complete':'working';
    const label=document.createElement('span');label.className='analysis-status-text';
    if(complete){
      label.classList.add('analysis-status-summary');
      text.split(' · ').forEach((part,index)=>{
        if(index){const separator=document.createElement('span');separator.className='analysis-status-separator';separator.textContent=' · ';label.append(separator);}
        const item=document.createElement('span');item.className=index?'analysis-status-metric':'analysis-status-completion';
        const hint=part.indexOf('（');item.textContent=hint<0?part:part.slice(0,hint);
        if(hint>=0){const extra=document.createElement('span');extra.className='analysis-status-extra';extra.textContent=part.slice(hint);item.append(extra);item.title=part;}
        if(/尚未确认|尚未识别/.test(part))item.classList.add('analysis-status-warning');
        label.append(item);
      });
    }else label.textContent=text||'';
    status.replaceChildren(label);status.hidden=!text;
    if(system){if(!complete)system.hidden=true;status.append(system);}
    if(adjustments&&document.getElementById('referenceAdjustmentControl')){
      const trigger=document.createElement('button');trigger.type='button';trigger.id='referenceAdjustmentTrigger';trigger.className='reference-adjustment-trigger';trigger.textContent='调整文献区域';trigger.title='参考文献区域识别有误？点击调整';trigger.setAttribute('aria-controls','referenceAdjustmentControl');trigger.setAttribute('aria-expanded',String(!document.getElementById('referenceAdjustmentControl').hidden));
      trigger.addEventListener('click',()=>window.CitationReviewEditor.setAdjustmentOpen(document.getElementById('referenceAdjustmentControl').hidden));status.append(trigger);
      const panel=document.getElementById('referenceAdjustmentControl');if(status.nextElementSibling!==panel)status.after(panel);
    }
    window.CitationI18n?.translateDOM(status);
  }
  function invalidateLocalDocument(){
    clearCommentUndo();
    setResultState('empty');
    completedReview=null;
    window.CitationReviewExport?.clear();
    documentGeneration++;checkSerial++;importController?.abort();importController=null;
    window.CitationAnalysis?.cancel('review');window.CitationAnalysis?.cancel('review-import');window.CitationAnalysis?.cancel('review-distribution');window.CitationRuleRuntime?.cancel?.();
    citationReader?.clear();referenceBacklinks?.clear();readingHistory.length=0;updateReturnButton();
    pdfViewer?.setCitationLinks([],null);
    pdfViewer?.setReferenceLinks([],null);
    docxViewer?.setReferenceLinks(null);
    commentSourceAnchors.clear();renderedComments=[];
    exportCheckSerial=-1;
    const exportButton=document.getElementById('btnExportIssues');if(exportButton)exportButton.disabled=true;
    document.getElementById('reviewSessionPanel')?.remove();
    document.getElementById('cmList')?.replaceChildren();
    const count=document.getElementById('cmCount');if(count)count.textContent='…';
    currentDocumentIdentity=null;document.getElementById('referenceAdjustmentControl')?.remove();document.getElementById("referenceRegionControl")?.remove();
  }

  function isItalicElement(el){
    if(!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    const tag = el.tagName && el.tagName.toLowerCase();
    return tag === 'i' || tag === 'em';
  }
  function isItalicNode(node){
    let cur = node && node.nodeType === Node.ELEMENT_NODE ? node : (node && node.parentElement);
    while(cur && cur !== editor){
      if(isItalicElement(cur)) return true;
      cur = cur.parentElement;
    }
    return false;
  }
  function isBoldNode(node){
    let cur = node && node.nodeType === Node.ELEMENT_NODE ? node : (node && node.parentElement);
    while(cur && cur !== editor){
      const tag = cur.tagName && cur.tagName.toLowerCase();
      if(tag === 'b' || tag === 'strong') return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function mergeRanges(ranges){
    const sorted = (ranges || []).slice().sort((a,b) => a[0]-b[0]);
    const out = [];
    for(const r of sorted){
      if(out.length === 0){ out.push(r); continue; }
      const last = out[out.length-1];
      if(r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else out.push(r);
    }
    return out;
  }

  function ensureLineStructure(){
    if(editor.childNodes.length === 0) return;
    const hasBlock = Array.from(editor.childNodes).some(n => n.nodeType === Node.ELEMENT_NODE && ['div','p'].includes((n.tagName||'').toLowerCase()));
    if(hasBlock) return;
    if(window.CitationRichText){
      editor.replaceChildren(...window.CitationRichText.lines(editor.innerHTML));
      return;
    }
    const raw = editor.innerHTML;
    const temp = document.createElement('div');
    temp.innerHTML = raw.replace(/<br\s*\/?\s*>/gi, '\n');
    const text = temp.textContent || '';
    const lines = text.split(/\r?\n/);
    editor.innerHTML = '';
    for(const line of lines){
      const div = document.createElement('div');
      div.textContent = line;
      editor.appendChild(div);
    }
  }

  function extractLineInfo(lineEl){
    const walker = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT, null);
    let raw = '';
    const italicAt = [];
    const boldAt = [];
    while(walker.nextNode()){
      const node = walker.currentNode;
      const nt = node.nodeValue || '';
      for(const ch of nt){
        raw += ch;
        italicAt.push(isItalicNode(node));
        boldAt.push(isBoldNode(node));
      }
    }
    const mapped = [];
    for(let i=0;i<raw.length;i++){
      let ch = raw[i];
      const space = /\s/.test(ch);
      if(ch === ' ') ch = ' ';
      mapped.push({ ch, italic: italicAt[i], bold: boldAt[i], space });
    }
    let start = 0, end = mapped.length;
    while(start < end && mapped[start].space) start++;
    while(end > start && mapped[end-1].space) end--;
    const seg = mapped.slice(start, end);

    let text = '';
    const italics = [];
    const bolds = [];
    for(let i=0;i<seg.length;i++){
      const m = seg[i];
      const pos = text.length;
      text += m.ch;
      if(m.italic) italics.push([pos, pos+1]);
      if(m.bold) bolds.push([pos, pos+1]);
    }
    return {
      html: sanitizeEditorHtml(lineEl.innerHTML),
      text,
      rawText: text,
      italics: mergeRanges(italics),
      bolds: mergeRanges(bolds),
      page: (lineEl.dataset && lineEl.dataset.page) ? parseInt(lineEl.dataset.page, 10) : null
    };
  }

  function getReferenceBlocks(){
    if(!['pdf','word'].includes(currentSourceType) && window.CitationRichText) return window.CitationRichText.referenceBlocks(editor.innerHTML);
    ensureLineStructure();
    const blocks = Array.from(editor.children)
      .filter(el => el.tagName && ['div','p'].includes(el.tagName.toLowerCase()));
    const infos = blocks.map((line, index) => {
      const info = extractLineInfo(line);
      if(currentSourceType === 'pdf' || currentSourceType === 'word'){
        const sourceIndex = currentSourceType === 'word' ? line.dataset?.wordReferenceIndex : line.dataset?.pdfReferenceIndex;
        const source = lastReferenceSourceBlocks[sourceIndex != null ? Number(sourceIndex) : index];
        // These paragraphs are already complete references, grouped with PDF
        // indentation. Do not merge unfamiliar institution names a second time.
        if(source && source.text === info.text){
          info.referenceBoundary = true;
          info.pdfReferenceSource = source;
        }
      }
      return info;
    });
    const groups = window.CitationReferenceSplitter.groupReferenceLines(infos, info => info.text);

    const result = groups.map(g => {
      let text = '';
      const italics = [];
      const bolds = [];
      for(const info of g){
        if(text.length > 0) text += ' ';
        const base = text.length;
        text += info.text;
        for(const [s,e] of (info.italics||[])) italics.push([s+base, e+base]);
        for(const [s,e] of (info.bolds||[])) bolds.push([s+base, e+base]);
      }
      return {
        text,
        rawText: text,
        italics: mergeRanges(italics),
        bolds: mergeRanges(bolds),
        html: g.map(x => x.html).join('<br>'),
        page: g[0].page || null
      };
    });
    if(currentSourceType === 'word'){
      result.forEach((block,index) => {
        const group=groups[index],source=group.length===1?group[0].pdfReferenceSource:null;
        if(source)result[index]={...source,...block,superscripts:source.superscripts || []};
      });
    }
    if(currentSourceType === 'pdf'){
      result.forEach((block, index) => {
        const group = groups[index];
        const source = group.length === 1 ? group[0].pdfReferenceSource : null;
        if(!source) return;
        block.sourceSpans = source.sourceSpans || [];
        block.sourceID=source.sourceID;
        block.referenceSectionID=source.referenceSectionID;
        block.pdfLinks=source.pdfLinks||[];
        block.superscripts=source.superscripts||[];
        block.boundaryCandidates=source.boundaryCandidates||[];
        block.styleInfoAvailable = source.styleInfoAvailable === true;
        if(Array.isArray(source.italicStyleRanges)){
          block.italicStyleRanges = source.text === block.text ? source.italicStyleRanges : [[0,block.text.length,'unknown']];
        }
        block.pages = source.pages || [];
        block.page = source.page || block.page;
        block.pageEnd = source.pageEnd || block.page;
      });
    }
    if(currentSourceType === 'pdf'){
      result.forEach(block => {
        if(!Array.isArray(block.italicStyleRanges)) block.italicStyleRanges = [[0,block.text.length,'unknown']];
      });
    }
    return result;
  }


  function setEditorFromText(text){
    const lines = (text || '').replace(/\r\n/g,'\n').split('\n');
    editor.innerHTML = '';
    for(const l of lines){
      const div = document.createElement('div');
      div.textContent = l;
      editor.appendChild(div);
    }
  }
  function setEditorFromHtml(html){
    editor.innerHTML = sanitizeEditorHtml(html);
  }

// ==================================================================
  // 编辑器工具栏
  // ==================================================================
  function exec(cmd){
    editor.focus();
    try{ document.execCommand(cmd, false, null); } catch(e){ /* ignore */ }
  }
  function clearFormatting(){
    editor.focus();
    try{ document.execCommand('removeFormat', false, null); } catch(e){ /* ignore */ }
  }
  async function pastePlain(){
    editor.focus();
    let text = '';
    try{ text = await navigator.clipboard.readText(); }
    catch(e){
      alert('无法读取剪贴板（可能是浏览器权限限制）。你可以用 Cmd/Ctrl+Shift+V 粘贴纯文本。');
      return;
    }
    const lines = text.replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n');
    const frag = document.createDocumentFragment();
    for(const l of lines){
      const div = document.createElement('div');
      div.textContent = l;
      frag.appendChild(div);
    }
    const isEmpty = !normalizeSpace(editor.textContent || '');
    if(isEmpty) editor.innerHTML = '';
    editor.appendChild(frag);
  }

  // ==================================================================
  // 示例 / 清空
  // ==================================================================
  function fillExample(){
    const tb = document.getElementById('txtBody');
    if(tb){ tb.value = `Recent research on student engagement has emphasized the role of teacher feedback in language-learning classrooms. Smith and Lee (2021) found that oral feedback significantly increases classroom participation, a conclusion echoed by Johnson et al. (2019) in a large-scale meta-analysis. Brown and Cortazzi (2012) further argued that cultural context shapes how learners interpret such feedback, while White (2015) cautioned that self-regulation mediates these effects. In a related strand, Davis (1986) laid the foundation for cognitive models of learning that remain influential today.

Policy has also begun to respond to these findings. The Ministry of Science (2020) issued a code of conduct for graduate supervisors, and Clark (2020) reviewed broader learning transitions across institutions. van den Berg and Jansen (2016) demonstrated that self-regulation training improves outcomes, and Miller, Lewis, et al. (2014) advocated task-based approaches in language education. Taylor (2018) provided a comprehensive case-study framework still widely used. Nevertheless, one recent synthesis (Green, 2022) remains underexplored in current debates.\n`;
    }

    setEditorFromHtml(`
<div>Davis, R. M. (1986). THE ARCHITECTURE OF LEARNING. Example University Press. https://doi.org/10.0000/example1986</div>
<div>Brown, L., &amp; Cortazzi, M. (2012). Researching learners. Palgrave.</div>
<div>Clark, P. (2020). Learning transitions reviewed. Sample Energy Journal, 5(12), 1040-1045.</div>
<div>Johnson, A. C., Green, L., Patel, S., Kim, H., Wong, Y., &amp; Cooper, D. (2021). A meta-analysis on feedback and academic motivation. Educational Psychology Review, 41(7), 922-947. https://doi.org/10.1080/example.2019.0000000</div>
<div>Miller, P., Lewis, T., &amp; Moore, K. (2014). Task-based approaches in language education. Language Education Review, 47(4), 1-12.</div>
<div>Ministry of Science. (2020, November 11). Code of conduct for graduate supervisors. http://www.example-ministry.gov.xx/policy/2020/supervisors</div>
<div>Smith, A., &amp; Lee, M. (2021). Student engagement and teacher feedback in EFL classrooms. Journal of Language Teaching, 3(4), 11-20. https://doi.org/10.1177/example2021</div>
<div>Taylor, R. K. (2018). Case Study Research and Applications. Example Publishing.</div>
<div>van den Berg, R., &amp; Jansen, M. (2016). Self-regulation in learning. Educational Psychology Review, 12(3), 200-215.</div>
<div>White, J. (2015). Emotion and self-regulation. Example Publishing.</div>
`.replace(/<\/div>\n/g, '</div><div><br></div>\n').trim());
  }

  function updateFileNameBadge(name){
    const el = document.getElementById('fileName');
    if(!el) return;
    name = (name || '').trim();
    if(name){
      el.textContent = '📄 ' + name;
      el.title = name;
      el.hidden = false;
    } else {
      el.hidden = true;
      el.textContent = '';
    }
  }

  function clearAll(){
    invalidateLocalDocument();analysisStatus('');
    commentState.clear();
    resetIgnoredCategories();
    reviewContext=null;reviewModel=null;reviewSourceBody='';reviewIssueEntries.clear();document.getElementById('reviewSessionPanel')?.remove();
    resetSourceSearch();
    lastBodyParagraphs = null;
    lastBodySourceBlocks = [];
    lastReferenceSourceBlocks = [];
    currentSourceType = 'paste';
    currentPdfBytes = null;
    currentPdfLabels = null;
    currentDocxBytes = null;
    currentDocxKey = null;
    if(docxViewer) docxViewer.clear();
    if(pdfViewer) pdfViewer.destroy();
    hidePageStatus();
    const tbClear = document.getElementById('txtBody');
    if(tbClear){ tbClear.value = ''; }
    setEditorFromHtml('');
    renderComments([], { missing:0, year:0, unused:0, format:0 });
    showEdit();
    updateFileNameBadge('');window.CitationReviewActions?.reset();
    try { localStorage.removeItem('cr_current_file'); } catch(_){}
  }

  // ==================================================================
  // Word (.docx) 导入
  // ==================================================================
  function refsHtmlFromParagraphs(refParas){
    return (refParas || []).map((p,index) => `<div data-word-reference-index="${index}"${Number(p.page)>0?` data-page="${p.page}"`:''}>${p.html || window.CitationDocxImporter.renderRanges(p)}</div>`).join('');
  }

  function splitBodyAndReferences(doc){
    const automatic=window.CitationDocxImporter.structure(doc);
    const parsed=window.CitationReviewSession?.applyPartition(automatic)||automatic;
    const found=parsed.sectionBounds.found;
    let text=found?`已从 Word 导入：正文约 ${parsed.bodyBlocks.length} 段，参考文献约 ${parsed.referenceBlocks.length} 项，已保留原文结构和格式。已自动开始检测。`:'未能确认参考文献区域，已保留全部正文。请核对参考文献区域或将列表粘贴到右侧框。';
    if(parsed.excludedMetadataCount)text+=` 已忽略 ${parsed.excludedMetadataCount} 处文档统计信息。`;
    return {...parsed,bodyParagraphs:parsed.bodyBlocks,refsParagraphs:parsed.referenceBlocks,note:{kind:found?'ok':'warn',text}};
  }

  function showImportMsg(kind, text, duration){
    window.CitationNotice.show(document.getElementById('importMsg'), text, { kind, duration });
  }

  let lastBodyParagraphs = null; // 导入后保留的正文段落（含原文件页码）；手动输入时为 null
  let lastBodySourceBlocks = [];
  let lastReferenceSourceBlocks = [];
  let currentSourceType = 'paste';
  let currentPdfBytes = null;
  let currentPdfLabels = null;
  let pdfViewer = null;
  let currentDocxBytes = null;
  let currentDocxKey = null;
  let docxViewer = null;
  const commentSourceAnchors = new Map();

  function ensureDocxViewer(){
    let container = document.getElementById('docxSourceView');
    if(!container){
      container = document.createElement('div');
      container.id = 'docxSourceView';
      container.className = 'docx-source-view';
      container.hidden = true;
      document.getElementById('reviewToolbarStack').after(container);
    }
    if(!docxViewer && window.CitationDocxViewer?.create) docxViewer = window.CitationDocxViewer.create(container);
    return { container, viewer: docxViewer };
  }
  function loadDocxSource(data, key){
    if(!data || (key && key === currentDocxKey)) return;
    currentDocxBytes = data;
    currentDocxKey = key || data;
    const { viewer } = ensureDocxViewer();
    if(!viewer){ showImportMsg('err', 'Word 原文渲染模块未加载，请刷新页面。'); return; }
    viewer.load(data).then(() => {
      const outline=document.querySelector('#docView .docx-source-toolbar');
      if(outline)integrateSourceToolbar(outline);
      syncSourceToolbars();updateReviewToolbarHeight();
      if(currentDocxBytes === data && currentSourceType === 'word' && !document.getElementById('docView').hidden){
        showPageStatus();
        if(!sourceSearchBar.hidden && sourceSearchInput.value.trim()) searchSource();
      }
    }).catch(error => {
      if(currentDocxBytes !== data) return;
      currentDocxBytes = null;
      currentDocxKey = null;
      viewer.clear();
      showReview();
      showImportMsg('err', 'Word 原文排版渲染失败：' + (error?.message || error));
    });
  }

  function ensurePdfViewer(){
    let container = document.getElementById('pdfSourceView');
    if(!container){
      container = document.createElement('div');
      container.id = 'pdfSourceView';
      container.className = 'pdf-source-view';
      container.hidden = true;
      document.getElementById('reviewToolbarStack').after(container);
    }
    if(!pdfViewer && window.CitationPdfImporter?.createViewer){
      pdfViewer = window.CitationPdfImporter.createViewer(container);
      const toolbar = container.querySelector('.pdf-source-toolbar');
      integrateSourceToolbar(toolbar);
      toolbar.hidden = true;
      reviewToolbarResizeObserver.observe(toolbar);
    }
    return { container, viewer: pdfViewer };
  }

  function anchorFromBlock(block, index){
    const source = block?.sourceSpans?.length ? block : lastReferenceSourceBlocks[index];
    if(!source?.sourceSpans?.length) return null;
    return { page:source.page || source.sourceSpans[0].page, pageEnd:source.pageEnd || source.page, sourceSpans:source.sourceSpans };
  }

  function bodySourceAtRange(bodyText, start, end, sourceRanges, clip=false){
    if(sourceRanges?.length){
      const anchors=sourceRanges.map(([s,e])=>bodySourceAtRange(bodyText,s,e,null,clip)).filter(Boolean);
      const sourceSpans=anchors.flatMap(anchor=>anchor.sourceSpans);
      return sourceSpans.length?{page:sourceSpans[0].page,pageEnd:sourceSpans.at(-1).page,sourceSpans}:null;
    }
    if(start == null || !lastBodySourceBlocks.length) return null;
    let cursor = 0;
    const regions = [];
    for(const block of lastBodySourceBlocks){
      if(!block?.text) continue;
      let blockStart = bodyText.indexOf(block.text, cursor);
      if(blockStart < 0) blockStart = cursor;
      const blockEnd = blockStart + block.text.length;
      if(start < blockEnd && (end == null || end > blockStart)){
        const localStart = Math.max(0, start - blockStart);
        const localEnd = Math.min(block.text.length, (end == null ? start + 1 : end) - blockStart);
        const matching = (block.sourceSpans || []).filter(span => span.end > localStart && span.start < localEnd);
        regions.push(...(clip&&window.CitationPdfImporter?.sourceRangeSpans?window.CitationPdfImporter.sourceRangeSpans(block,localStart,localEnd):clip?matching.map(span=>{
          const from=Math.max(span.start,localStart),to=Math.min(span.end,localEnd),length=span.end-span.start;
          return {...span,start:from,end:to,x:span.x+span.width*(from-span.start)/length,width:span.width*(to-from)/length};
        }):matching.length?matching:block.sourceSpans||[]));
      }
      cursor = blockEnd;
    }
    if(!regions.length) return null;
    return { page:regions[0].page, pageEnd:regions[regions.length-1].page, sourceSpans:regions };
  }

  function updateReturnButton(){
    let button=document.getElementById('btnReturnReading');
    if(!button){button=document.createElement('button');button.id='btnReturnReading';button.type='button';button.className='td-btn small review-label-action';button.textContent='返回原处';button.title='返回阅读位置';button.setAttribute('aria-label','返回阅读位置');button.addEventListener('click',returnToReading);document.getElementById('btnSearchSource').before(button);}
    button.hidden=!readingHistory.length;
  }
  function rememberReadingPosition(focus){
    const scroll=document.querySelector('.td-doc-scroll');
    readingHistory.push({generation:documentGeneration,identity:currentDocumentIdentity?.sourceID,type:currentSourceType,body:document.getElementById('txtBody')?.value,refs:editor.textContent,pdf:currentSourceType==='pdf'?pdfViewer?.getReadingPosition():null,top:scroll?.scrollTop||0,left:scroll?.scrollLeft||0,windowTop:window.scrollY,focus:focus||document.activeElement});
    if(readingHistory.length>30)readingHistory.shift();updateReturnButton();
  }
  async function returnToReading(){
    const position=readingHistory.pop();updateReturnButton();if(!position)return;
    if(position.generation!==documentGeneration||position.identity!==currentDocumentIdentity?.sourceID||position.type!==currentSourceType||position.body!==document.getElementById('txtBody')?.value||position.refs!==editor.textContent){readingHistory.length=0;updateReturnButton();return;}
    if(position.pdf){if(!await pdfViewer?.restoreReadingPosition(position.pdf)||position.generation!==documentGeneration)return;}
    else{const scroll=document.querySelector('.td-doc-scroll');if(scroll){scroll.scrollTop=position.top;scroll.scrollLeft=position.left;}window.scrollTo({top:position.windowTop,behavior:'instant'});}
    window.scrollTo({top:position.windowTop,behavior:'instant'});
    const focus=position.focus?.isConnected?position.focus:position.focus?.dataset?.backlinkReference!=null?document.querySelector(`[data-backlink-reference="${position.focus.dataset.backlinkReference}"]`):null;
    focus?.focus({preventScroll:true});
  }
  async function locateCitationReference(index,opener){
    rememberReadingPosition(opener);
    const block=reviewContext?.blocks[index]||getReferenceBlocks()[index];
    if(currentSourceType==='pdf'){const anchor=anchorFromBlock(block,index);if(anchor)await pdfViewer.locate({...anchor,decoration:'underline'});return;}
    const reference=document.querySelector(`${currentSourceType==='word'?'#docxSourceView':'#docRefs'} [data-reference-index="${index}"]`);
    if(reference){reference.scrollIntoView({block:'center',behavior:window.CitationMotion?.scrollBehavior()||'instant'});reference.classList.add('reference-location-underline');flashEl(reference,'flash-hl');}
  }
  async function locateReferenceCitation(cite,trigger){
    const body=document.getElementById('txtBody').value.replace(/\r\n/g,'\n');
    const ranges=cite.memberSourceRanges||cite.sourceRanges||[[cite.start,cite.end]];
    if(currentSourceType==='pdf'){
      const anchor=bodySourceAtRange(body,ranges[0][0],ranges.at(-1)[1],ranges,true);
      if(!anchor){showImportMsg('warn','未能在原文中定位此处引用。');return;}
      rememberReadingPosition(trigger);await pdfViewer?.locate(anchor);return;
    }
    const source=document.getElementById(currentSourceType==='word'&&currentDocxBytes?'docxSourceView':'docBody');
    const marks=[...source.querySelectorAll('[data-citation-group]')].filter(mark=>mark.dataset.citationGroup===cite.groupID&&(cite.memberIndex==null||Number(mark.dataset.citationMember)===cite.memberIndex));
    if(!marks.length){showImportMsg('warn','未能在原文中定位此处引用。');return;}
    rememberReadingPosition(trigger);
    document.querySelectorAll('#docView .reference-location-underline').forEach(el=>el.classList.remove('reference-location-underline'));
    marks[0].scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    marks[0].focus({preventScroll:true});marks.forEach(mark=>flashEl(mark,'flash-hl'));
  }
  function installCitationReader(model,body,blocks){
    if(!window.CitationReader||checkMode==='refs')return;
    if(!citationReader)citationReader=window.CitationReader.create({root:document.getElementById('docView'),locateReference:locateCitationReference,verifyReference:(raw,signal)=>window.CitationReportEngine.verifyOne(raw,signal),onDecision:(cite,ref)=>{
      if(reviewResultsState!=='current')return;
      const context=reviewContext,scope=window.CitationReviewSession.scope;
      const ok=context.decide(cite,ref?context.blocks[ref._idx].reviewReferenceKey:null);
      if(!ok)showImportMsg('warn','复核记录暂存失败，本次判断仅保留在内存中。',0);
      const history=JSON.stringify(window.CitationReviewSession.readRecord(context.key).history);
      offerCommentUndo('已更新引用判断',()=>{
        if(window.CitationReviewSession.scope!==scope||JSON.stringify(window.CitationReviewSession.readRecord(context.key).history)!==history)return null;
        return context.undo('citation');
      });
      runCheck();
    }});
    citationReader.setModel(model);
    if(window.CitationReferenceBacklinks){
      if(!referenceBacklinks)referenceBacklinks=window.CitationReferenceBacklinks.create({root:document.getElementById('docView'),locateCitation:locateReferenceCitation,pageAtCitation:cite=>bodyPageAtOffset(document.getElementById('txtBody').value.replace(/\r\n/g,'\n'),cite.start),onOpen:()=>citationReader?.close(false)});
      referenceBacklinks.setModel(model,body);
      if(currentSourceType==='pdf')pdfViewer?.setReferenceLinks(blocks.map((block,index)=>({index,anchor:anchorFromBlock(block,index)})),index=>referenceBacklinks.createControl(index));
      else if(currentSourceType==='word'&&currentDocxBytes)docxViewer?.setReferenceLinks(index=>referenceBacklinks.createControl(index));
      else document.querySelectorAll('#docRefs > li').forEach(li=>{const control=referenceBacklinks.createControl(Number(li.dataset.referenceIndex));if(control){li.classList.add('has-reference-backlink');li.append(control);}});
    }
    if(currentSourceType==='pdf'){
      const links=[];
      for(const cite of model.citations){
        const ranges=cite.memberSourceRanges||cite.sourceRanges||[[cite.start,cite.end]];
        if(!ranges.length)continue;
        const anchor=bodySourceAtRange(body,ranges[0][0],ranges.at(-1)[1],ranges,true);
        if(anchor)links.push({groupID:cite.groupID,memberIndex:cite.memberIndex,raw:cite.raw,anchor});
      }
      pdfViewer?.setCitationLinks(links,(id,button,member)=>citationReader.open(id,button,member));
    }else if(currentSourceType!=='word'||!currentDocxBytes){
      const root=document.getElementById('docBody'),parts=[...root.querySelectorAll('[data-body-start]')];
      for(const cite of model.citations){
        if(parts.length){for(const part of parts){const base=Number(part.dataset.bodyStart),end=base+part.textContent.length;for(const [a,b] of cite.memberSourceRanges||cite.sourceRanges||[[cite.start,cite.end]])if(a<end&&b>base)window.CitationReader.markRange(part,Math.max(0,a-base),Math.min(end,b)-base,cite.groupID,cite.memberIndex);}}
        else {
          // BR nodes represent source newlines. Add virtual offsets by using
          // a dedicated range renderer for the unpaged text preview.
          markPlainCitation(root,body,cite);
        }
      }
    }
  }
  function markPlainCitation(root,body,cite){
    const nodes=[];let offset=0;
    function visit(node){if(node.nodeType===Node.TEXT_NODE){nodes.push({node,start:offset,end:offset+node.nodeValue.length});offset+=node.nodeValue.length;}else if(node.nodeName==='BR')offset++;else node.childNodes.forEach(visit);}
    visit(root);
    for(const [start,end] of [...(cite.memberSourceRanges||cite.sourceRanges||[[cite.start,cite.end]])].reverse())for(const item of [...nodes].reverse()){
      if(item.start>=end||item.end<=start)continue;
      const selected=item.node.splitText(Math.max(0,start-item.start));selected.splitText(Math.min(end,item.end)-Math.max(start,item.start));
      const span=document.createElement('span');span.className='citation-text-link';span.dataset.citationGroup=cite.groupID;if(Number.isInteger(cite.memberIndex))span.dataset.citationMember=String(cite.memberIndex);span.tabIndex=0;span.setAttribute('role','button');span.setAttribute('aria-label','查看引用与对应参考文献');selected.replaceWith(span);span.appendChild(selected);
    }
  }
  async function importWordFile(file){
    if(!file) return;
    const name = (file.name || "").toLowerCase();
    if(!name.endsWith(".docx")){
      showImportMsg("err", "目前仅支持 .docx 格式（Word 2007 及以上）。.doc 旧格式请在 Word 中“另存为” .docx 后重试。");
      return;
    }
    invalidateLocalDocument();const generation=documentGeneration;
    const controller=new AbortController();importController=controller;
    showImportMsg("", "正在读取并解析 Word 文档…", 0);
    let fullText;
    try{
      fullText = await window.CitationDocxImporter.parse(file);
      if(generation!==documentGeneration||controller.signal.aborted)return;
      currentDocumentIdentity=await window.CitationAnalysis?.identify(file);
      if(generation!==documentGeneration||controller.signal.aborted)return;
    }catch(e){
      if(generation!==documentGeneration||controller.signal.aborted)return;
      showImportMsg("err", "读取 Word 文档失败：" + (e && e.message ? e.message : e));
      try { localStorage.removeItem("cr_current_file"); } catch(_){}
      return;
    }

    resetSourceSearch();
    const { body, bodyParagraphs, refsParagraphs, note } = splitBodyAndReferences(fullText);
    reviewSourceBody=body;
    showReferenceRegionControl(window.CitationReviewSession?.applyPartition(window.CitationDocxImporter.structure(fullText))||window.CitationDocxImporter.structure(fullText),file.name);
    currentSourceType = 'word';
    currentPdfBytes = null;
    currentPdfLabels = null;
    lastBodySourceBlocks = [];
    lastReferenceSourceBlocks = refsParagraphs || [];
    if(pdfViewer) pdfViewer.destroy();
    lastBodyParagraphs = bodyParagraphs?.length ? bodyParagraphs : null;
    loadDocxSource(file, file);
    const txtBodyEl = document.getElementById("txtBody");
    if(txtBodyEl){ txtBodyEl.value = body; }
    editor.innerHTML = sanitizeEditorHtml(refsHtmlFromParagraphs(refsParagraphs));
    Array.from(editor.children).forEach((line, index) => {
      line.dataset.wordReferenceIndex = String(index);
      const page = refsParagraphs[index] && Number(refsParagraphs[index].page);
      if(Number.isInteger(page) && page > 0) line.dataset.page = String(page);
    });
    startCheck();
    updateFileNameBadge(file.name);
    try { localStorage.setItem("cr_current_file", file.name); } catch(e){}
    if(note){
      const pageNote = ' 审阅区已用 docxjs 渲染原文档版式；页面划分由浏览器估算，可能与 Word 不一致。';
      const footnoteNote = fullText.footnoteCount > 0
        ? ` 已读取 ${fullText.footnoteCount} 条脚注，并在对应正文位置参与检测。`
        : '';
      showImportMsg(note.kind, note.text + footnoteNote + pageNote);
    }
  }

  async function applyPdfDocument(result, fileName, autoRun){
    const generation=documentGeneration;
    reviewSourceBody=result.body||result.bodyText||'';
    currentDocumentIdentity=result.sourceID?{sourceID:result.sourceID,parserVersion:result.parserVersion}:currentDocumentIdentity;
    resetSourceSearch();
    resetIgnoredCategories();
    currentDocxBytes = null;
    currentDocxKey = null;
    docxViewer?.clear();
    currentSourceType = 'pdf';
    currentPdfBytes = result.pdfBytes || currentPdfBytes;
    currentPdfLabels = result.pageLabels || currentPdfLabels;
    lastBodySourceBlocks = Array.isArray(result.bodyBlocks) ? result.bodyBlocks : [];
    lastReferenceSourceBlocks = Array.isArray(result.referenceBlocks) ? result.referenceBlocks : [];
    lastBodyParagraphs = lastBodySourceBlocks.filter(block => block?.text).map(block => ({ ...block, page:Number(block.page)||null }));
    const body = document.getElementById('txtBody');
    if(body) body.value = result.body || result.bodyText || '';
    editor.innerHTML = sanitizeEditorHtml(lastReferenceSourceBlocks.map(block => `<div${Number(block.page)>0?` data-page="${Number(block.page)}"`:''}>${block.html || escapeHtml(block.text || '')}</div>`).join(''));
    Array.from(editor.children).forEach((line,index) => {
      line.dataset.pdfReferenceIndex = String(index);
      const page = Number(lastReferenceSourceBlocks[index]?.page);
      if(page > 0) line.dataset.page = String(page);
    });
    const { container, viewer } = ensurePdfViewer();
    container.hidden = false;
    if(currentPdfBytes && viewer && (!result.pdfDocumentRetained||!viewer.hasDocument?.())) await viewer.load(currentPdfBytes, currentPdfLabels, result.partitionLines?.length?result.partitionLines:[...lastBodySourceBlocks,...lastReferenceSourceBlocks]);
    if(generation!==documentGeneration)return;
    viewer?.setOutline(result.documentStructure||result.sectionBounds?.structure,rememberReadingPosition);
    updateFileNameBadge(fileName || '');
    showReferenceRegionControl(result,fileName);
    try { localStorage.setItem('cr_current_file', fileName || ''); } catch(_) {}
    window.CitationReviewActions?.reset();
    if(autoRun) runCheck();
  }

  function showReferenceRegionControl(result,fileName){
    const previous=document.getElementById('referenceRegionControl');
    const open=Boolean(previous?.open);previous?.remove();
    const partition=window.CitationReviewSession?.partitionContext(result);if(!partition)return;
    const generation=documentGeneration;
    const applyPartition=async()=>{
      if(generation!==documentGeneration)return;
      const adjustmentOpen=!document.getElementById('referenceAdjustmentControl')?.hidden;
      const revised=window.CitationReviewSession.applyPartition(result);
      Object.assign(revised,{pdfBytes:currentPdfBytes,sourceID:currentDocumentIdentity?.sourceID,sourceType:result.partitionFormat==='word'?'word':'pdf',pdfDocumentRetained:true,fileName});
      checkSerial++;window.CitationAnalysis?.cancel('review');citationReader?.clear();readingHistory.length=0;updateReturnButton();
      if(revised.sourceType==='pdf')await applyPdfDocument(revised,fileName,true);
      else {await window.CitationReviewerPage.applyWorkspaceDocument({...revised,docxBytes:currentDocxBytes,docxToken:currentDocxKey});runCheck();}
      if(adjustmentOpen)window.CitationReviewEditor?.setAdjustmentOpen(true,false);
      window.dispatchEvent(new CustomEvent('cr:partition-change',{detail:revised}));
    };
    const details=window.CitationReviewEditor?.renderRegion({result,partition,open,
      onApply:async(start,end,index)=>{
        if(generation!==documentGeneration)return false;
        const saved=partition.set(start,end,index);await applyPartition();
        if(!saved)showImportMsg('warn','区域判断暂存失败，关闭页面后可能丢失。',0);
        return generation===documentGeneration;
      },
      onUndo:async()=>{
        if(generation!==documentGeneration)return false;
        const saved=partition.undo();await applyPartition();
        if(!saved)showImportMsg('warn','撤销暂存失败，关闭页面后可能丢失。',0);
        return generation===documentGeneration;
      }
    });
    if(details)window.CitationReviewEditor.mountRegion(details);
  }


  async function importPdfFile(file){
    if(!file) return;
    if(!window.CitationPdfImporter?.parse){ showImportMsg('err', 'PDF 解析模块未加载，请刷新页面后重试。'); return; }
    invalidateLocalDocument();const generation=documentGeneration,controller=new AbortController();importController=controller;
    showImportMsg('', '正在本地解析 PDF…', 0);
    try{
      currentPdfBytes=new Uint8Array(await file.arrayBuffer());
      if(generation!==documentGeneration)return;
      currentSourceType='pdf';currentDocxBytes=null;docxViewer?.clear();
      lastBodySourceBlocks=[];lastReferenceSourceBlocks=[];lastBodyParagraphs=null;
      const bodyInput=document.getElementById('txtBody');if(bodyInput)bodyInput.value='';editor.replaceChildren();renderComments([],{});
      document.getElementById('txtBody')?.setAttribute('aria-busy','true');
      ensurePdfViewer();showReview();analysisStatus('原文已打开 · 正在导入，引用和条目数量尚未完成');
      await pdfViewer.load(currentPdfBytes,null);
      if(generation!==documentGeneration)return;
      const parse=()=>window.CitationPdfImporter.parse(file,(page,total)=>{if(generation===documentGeneration)analysisStatus(`原文可阅读 · 提取 ${page} / ${total} 页`);},{signal:controller.signal,scope:'review-import',onStage:()=>analysisStatus('原文可阅读 · 正在拆分参考文献')});
      const result = window.CitationAnalysis?await window.CitationAnalysis.parseFile(file,parse,{signal:controller.signal}):await parse();
      if(generation!==documentGeneration||controller.signal.aborted)return;
      result.pdfDocumentRetained=true;
      await applyPdfDocument(result, file.name, true);
      const range = result.referenceBlocks?.some(block => block.pageEnd && block.pageEnd !== block.page) ? '，已合并跨页参考文献' : '';
      const style = result.styleInfoAvailable ? '，已读取可识别的字体样式；无法判断的斜体将提示人工核对' : '；字体样式信息不足，斜体需在原文中人工核对';
      showImportMsg('ok', `已从 PDF 导入：共 ${result.pageCount} 页、约 ${result.referenceBlocks?.length || 0} 条参考文献${range}${style}。点击右侧批注可定位到原 PDF。`);
    }catch(e){
      if(generation!==documentGeneration||controller.signal.aborted)return;
      showImportMsg('err', '读取 PDF 失败：' + (e?.message || e));
      try { localStorage.removeItem('cr_current_file'); } catch(_) {}
    }finally{
      if(generation===documentGeneration)document.getElementById('txtBody')?.removeAttribute('aria-busy');
    }
  }

  // ==================================================================
  // 视图切换 / 高亮 / 批注渲染
  // ==================================================================
  function showReview(){
    document.getElementById('editArea').hidden = true;
    document.getElementById('docView').hidden = false;
    document.getElementById('reviewToolbar').hidden = false;
    updateReviewToolbarHeight();
    const pdfMode = currentSourceType === 'pdf' && !!currentPdfBytes;
    const wordMode = currentSourceType === 'word' && !!currentDocxBytes;
    document.getElementById('docPage').classList.add('review-active');
    const pdfToolbar = document.querySelector('#reviewSourceControls .pdf-source-toolbar');
    if(pdfToolbar) pdfToolbar.hidden = !pdfMode;
    updateReviewToolbarHeight();
    if(checkMode === 'full'){
      const title = document.querySelector('#docPage .doc-title');
      const subtitle = document.querySelector('#docPage .doc-sub');
      if(title) title.textContent = pdfMode ? 'PDF 原文审阅' : wordMode ? 'Word 原文审阅' : '引用检查';
      if(subtitle) subtitle.textContent = pdfMode
        ? '左侧显示导入的 PDF 原版式；点击右侧批注可定位到原文。'
        : wordMode
        ? '左侧显示导入的 Word 版式；点击文中的标注或右侧批注可跳转。页面划分可能与 Word 不一致。'
        : '左侧为导入的正文与参考文献列表；右侧以批注形式标注问题之处。点击高亮文字或批注卡片可互相跳转。';
    }else{
      const title=document.querySelector('#docPage .doc-title');
      if(title)title.textContent='格式检查';
    }
    document.querySelector('#docView')?.closest('.td-page')?.classList.toggle('word-source-active', wordMode);
    const pdfSource = document.getElementById('pdfSourceView');
    if(pdfSource) pdfSource.hidden = !pdfMode;
    updateReviewToolbarHeight();
    const docxSource = document.getElementById('docxSourceView');
    if(docxSource) docxSource.hidden = !wordMode;
    const body = document.getElementById('docBody');
    const refsTitle = document.querySelector('#docView .doc-refs-title');
    const refs = document.getElementById('docRefs');
    if(body) body.hidden = pdfMode || wordMode || (checkMode === 'refs');
    if(refsTitle) refsTitle.hidden = pdfMode || wordMode;
    if(refs) refs.hidden = pdfMode || wordMode;
    if(pdfMode){ hidePageStatus(); pdfViewer?.render(); }
    else if(wordMode) showPageStatus();
    else if(lastBodyParagraphs) showPageStatus(); else hidePageStatus();
    syncSourceToolbars();updateReviewToolbarHeight();
    const jumpButton = document.getElementById('btnJumpReferences');
    if(jumpButton) jumpButton.disabled = !refs?.children.length;
  }
  function showEdit(){
    document.getElementById('docPage').classList.remove('review-active');
    resetSourceSearch();
    document.getElementById('docView').hidden = true;
    document.getElementById('reviewToolbar').hidden = true;
    syncSourceToolbars();
    const pdfToolbar = document.querySelector('#reviewSourceControls .pdf-source-toolbar');
    if(pdfToolbar) pdfToolbar.hidden = true;
    updateReviewToolbarHeight();
    document.getElementById('editArea').hidden = false;
    document.getElementById('docPage').classList.remove('word-source-active');
    const jumpButton = document.getElementById('btnJumpReferences');
    if(jumpButton) jumpButton.disabled = true;
    hidePageStatus();
  }

  // 原文搜索：仅改变审阅视图的高亮，不改变输入内容和检测规则。
  const sourceSearchBar = document.getElementById('sourceSearchBar');
  const sourceSearchInput = document.getElementById('sourceSearchInput');
  let sourceSearchMatches = [], sourceSearchIndex = -1, sourceSearchSerial = 0;
  let sourceSearchTimer = null, sourceSearchQuery = '';

  function updateSourceSearchStatus(message){
    document.getElementById('sourceSearchStatus').textContent = message || (sourceSearchMatches.length ? `${sourceSearchIndex + 1} / ${sourceSearchMatches.length}` : '未找到');
    document.getElementById('sourceSearchPrev').disabled = !sourceSearchMatches.length;
    document.getElementById('sourceSearchNext').disabled = !sourceSearchMatches.length;
  }
  function clearSourceSearchMarks(){
    window.CitationDocumentSearch.clear(document.getElementById('docView'));
    pdfViewer?.clearSearch?.();
  }
  function resetSourceSearch(){
    sourceSearchSerial++;
    clearTimeout(sourceSearchTimer);
    sourceSearchMatches = [];
    sourceSearchIndex = -1;
    sourceSearchQuery = '';
    clearSourceSearchMarks();
    sourceSearchBar.hidden = true;
    sourceSearchInput.value = '';
    document.getElementById('btnSearchSource').setAttribute('aria-expanded', 'false');
    updateSourceSearchStatus('输入关键词');
    updateReviewToolbarHeight();
  }
  async function locateSourceSearchMatch(){
    const match = sourceSearchMatches[sourceSearchIndex];
    if(!match) return;
    if(match.sourceSpans){
      await pdfViewer?.locate(match);
    }else{
      document.querySelectorAll('.source-search-match.active').forEach(el => el.classList.remove('active'));
      match.elements.forEach(el => el.classList.add('active'));
      match.elements[0]?.scrollIntoView({ block:'center', behavior:window.CitationMotion?.scrollBehavior()||'instant' });
    }
  }
  async function searchSource(){
    const serial = ++sourceSearchSerial;
    const query = sourceSearchInput.value.trim();
    clearSourceSearchMarks();
    sourceSearchQuery = query;
    sourceSearchMatches = [];
    sourceSearchIndex = -1;
    if(!query){ updateSourceSearchStatus('输入关键词'); return; }
    updateSourceSearchStatus('搜索中…');
    try{
      let matches;
      if(currentSourceType === 'pdf' && currentPdfBytes){
        matches = await pdfViewer.search(query);
      }else{
        if(currentSourceType === 'word' && currentDocxBytes && !docxViewer?.rendered){
          updateSourceSearchStatus('原文正在加载');
          return;
        }
        const roots = currentSourceType === 'word' && currentDocxBytes
          ? [...document.querySelectorAll('#docxSourceView section.docx p')]
          : [document.getElementById('docBody'), ...document.querySelectorAll('#docRefs > li')].filter(el => el && !el.hidden);
        matches = roots.flatMap(root => window.CitationDocumentSearch.highlight(root, query));
      }
      if(serial !== sourceSearchSerial || sourceSearchBar.hidden) return;
      sourceSearchMatches = matches;
      sourceSearchIndex = matches.length ? 0 : -1;
      updateSourceSearchStatus();
      await locateSourceSearchMatch();
    }catch(error){
      if(serial === sourceSearchSerial) updateSourceSearchStatus('搜索失败，请重试');
    }
  }
  function moveSourceSearch(direction){
    if(sourceSearchInput.value.trim() !== sourceSearchQuery || !sourceSearchMatches.length){ searchSource(); return; }
    if(!sourceSearchMatches.length) return;
    sourceSearchIndex = (sourceSearchIndex + direction + sourceSearchMatches.length) % sourceSearchMatches.length;
    updateSourceSearchStatus();
    locateSourceSearchMatch().catch(() => updateSourceSearchStatus('定位失败，请重试'));
  }
  function searchSourceFromComment(comment){
    if(!comment?.searchQuery) return;
    clearTimeout(sourceSearchTimer);
    sourceSearchBar.hidden = false;
    document.getElementById('btnSearchSource').setAttribute('aria-expanded', 'true');
    sourceSearchInput.value = comment.searchQuery;
    updateReviewToolbarHeight();
    sourceSearchInput.focus({ preventScroll:true });
    searchSource();
  }
  document.getElementById('btnSearchSource').addEventListener('click', () => {
    if(!sourceSearchBar.hidden){ resetSourceSearch(); return; }
    sourceSearchBar.hidden = false;
    document.getElementById('btnSearchSource').setAttribute('aria-expanded', 'true');
    updateSourceSearchStatus('输入关键词');
    sourceSearchInput.focus();
    updateReviewToolbarHeight();
  });
  sourceSearchInput.addEventListener('input', () => {
    sourceSearchSerial++;
    clearTimeout(sourceSearchTimer);
    sourceSearchMatches = [];
    sourceSearchIndex = -1;
    updateSourceSearchStatus(sourceSearchInput.value.trim() ? '搜索中…' : '输入关键词');
    sourceSearchTimer = setTimeout(searchSource, 180);
  });
  sourceSearchInput.addEventListener('keydown', event => {
    if(event.key === 'Escape'){
      event.preventDefault(); resetSourceSearch(); document.getElementById('btnSearchSource').focus();
    }else if(event.key === 'Enter'){
      event.preventDefault(); clearTimeout(sourceSearchTimer);
      moveSourceSearch(event.shiftKey ? -1 : 1);
    }
  });
  document.getElementById('sourceSearchPrev').addEventListener('click', () => moveSourceSearch(-1));
  document.getElementById('sourceSearchNext').addEventListener('click', () => moveSourceSearch(1));
  document.getElementById('sourceSearchClose').addEventListener('click', resetSourceSearch);


  async function jumpToReferences(){
    rememberReadingPosition();
    if(currentSourceType === 'pdf' && currentPdfBytes){
      const page = lastReferenceSourceBlocks.find(block => block?.text)?.page;
      if(page && pdfViewer){
        await pdfViewer.locate({ page });
        document.getElementById('pdfSourceView')?.scrollIntoView({ block:'start', behavior:window.CitationMotion?.scrollBehavior()||'instant' });
        return;
      }
      showImportMsg('err', '未找到参考文献所在的 PDF 页。');
      return;
    }
    if(currentSourceType === 'word' && currentDocxBytes){
      const reference = document.querySelector('#docxSourceView [data-reference-index="0"]');
      if(!reference){
        showImportMsg('err', docxViewer?.rendered ? '未能在 Word 原文中定位参考文献。' : 'Word 原文正在渲染，请稍后再试。');
        return;
      }
      (reference.closest('section.docx') || reference).scrollIntoView({ block:'start', behavior:window.CitationMotion?.scrollBehavior()||'instant' });
      return;
    }
    document.querySelector('#docView .doc-refs-title')?.scrollIntoView({ block:'start', behavior:window.CitationMotion?.scrollBehavior()||'instant' });
  }

  function buildHighlightedHtml(text, ranges){
    const sorted = ranges.slice().sort((a,b) => a.s - b.s);
    let out = '';
    let pos = 0;
    for(const r of sorted){
      if(r.s < pos) continue; // 跳过重叠
      if(r.s > pos) out += escapeHtml(text.slice(pos, r.s));
      const inner = escapeHtml(text.slice(r.s, r.e));
      out += `<span class="hl ${r.cls}" data-cmid="${r.id}" title="${escapeHtml(r.tip || '')}">${inner}</span>`;
      pos = r.e;
    }
    out += escapeHtml(text.slice(pos));
    return out.replace(/\n/g, '<br>');
  }

  // 依据导入时保留的正文段落（含原文件页码）重建带“第 N 页”分页标记的正文；无页码信息时返回 null
  function renderBodyHtml(text, ranges, paras){
    let html = '';
    let acc = 0;
    let prevPage = null;
    let hasAnyPage = false;
    for(const p of paras){
      if(!p.text) continue;
      let s = text.indexOf(p.text, acc);
      if(s < 0) s = acc; // 找不到（手动编辑过）则按当前游标近似
      const e = s + p.text.length;
      const local = ranges
        .filter(r => r.s < e && r.e > s)
        .map(r => ({ s: Math.max(s, r.s) - s, e: Math.min(e, r.e) - s, cls: r.cls, id: r.id, tip: r.tip }));
      const inner = buildHighlightedHtml(p.text, local);
      let mark = '';
      if(p.page && p.page > 0 && prevPage !== null && p.page !== prevPage){
        mark = `<div class="page-divider" data-page="${p.page}"><span>第 ${p.page} 页</span></div>`;
        hasAnyPage = true;
      }
      if(p.page && p.page > 0){ hasAnyPage = true; prevPage = p.page; }
      html += mark + `<div class="body-para" data-body-start="${s}"${p.page ? ` data-page="${p.page}"` : ''}>${inner}</div>`;
      acc = e;
    }
    return hasAnyPage ? html : null;
  }

  function bodyPageAtOffset(text, offset){
    if(!lastBodyParagraphs || offset == null) return null;
    let acc = 0;
    for(const p of lastBodyParagraphs){
      if(!p.text) continue;
      let start = text.indexOf(p.text, acc);
      if(start < 0) start = acc;
      const end = start + p.text.length;
      if(offset >= start && offset <= end) return p.page || null;
      acc = end;
    }
    return null;
  }

  // 底部状态栏：显示当前/总页码，随审阅区滚动更新
  function showPageStatus(){
    const sb = document.getElementById('pageStatus');
    if(!sb || document.getElementById('docView').hidden){ if(sb) sb.hidden = true; return; }
    const wordMode = currentSourceType === 'word' && !!currentDocxBytes;
    const renderedPages = wordMode ? document.querySelectorAll('#docxSourceView section.docx') : [];
    const sourcePages = (lastBodyParagraphs || []).map(p => Number(p.page) || 0)
      .concat(getReferenceBlocks().map(b => Number(b.page) || 0)).filter(p => p > 0);
    const hasEstimate = sourcePages.length > 0;
    document.getElementById('renderedPageStatus').hidden = !renderedPages.length;
    document.getElementById('estimatedPageStatus').hidden = !hasEstimate;
    document.getElementById('estimatedPageNote').hidden = !hasEstimate;
    if(renderedPages.length) document.getElementById('totRenderedPage').textContent = String(renderedPages.length);
    if(hasEstimate) document.getElementById('totPage').textContent = String(Math.max(...sourcePages));
    sb.hidden = !renderedPages.length && !hasEstimate;
    updatePageStatus();
  }
  function hidePageStatus(){
    const sb = document.getElementById('pageStatus');
    if(sb) sb.hidden = true;
  }
  function updatePageStatus(){
    const sb = document.getElementById('pageStatus');
    if(!sb || sb.hidden) return;
    const scroller = document.querySelector('.td-doc-scroll');
    if(!scroller) return;
    const toolbarBottom = document.getElementById('reviewToolbarStack').getBoundingClientRect().bottom;
    const line = Math.max(0, scroller.getBoundingClientRect().top, toolbarBottom) + 60;
    const wordMode = currentSourceType === 'word' && !!currentDocxBytes;
    if(wordMode){
      const sheets = [...document.querySelectorAll('#docxSourceView section.docx')];
      let currentSheet = 1;
      sheets.forEach((sheet, index) => { if(sheet.getBoundingClientRect().top <= line) currentSheet = index + 1; });
      document.getElementById('curRenderedPage').textContent = String(currentSheet);
      const page = sheets[currentSheet - 1];
      const onPage = page ? [...page.querySelectorAll('[data-source-page]')] : [];
      const markers = [...document.querySelectorAll('#docxSourceView [data-source-page]')];
      let estimated = markers.length ? Number(markers[0].dataset.sourcePage) : 1;
      markers.forEach(marker => {
        if(marker.getBoundingClientRect().top <= line) estimated = Number(marker.dataset.sourcePage) || estimated;
      });
      if(onPage.length && !onPage.some(marker => marker.getBoundingClientRect().top <= line)){
        estimated = Number(onPage[0].dataset.sourcePage) || estimated;
      }
      document.getElementById('curPage').textContent = String(estimated);
      return;
    }
    let estimated = 1;
    document.querySelectorAll('#docBody [data-page], #docRefs [data-page]').forEach(el => {
      if(el.getClientRects().length && el.getBoundingClientRect().top <= line) estimated = Number(el.dataset.page) || estimated;
    });
    document.getElementById('curPage').textContent = String(estimated);
  }

  function flashEl(el, cls){
    if(!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 1000);
  }

  // 仅高亮当前选中的批注对应位置，其余恢复为下划线
  function activateHl(cmid){
    document.querySelectorAll('#docView .hl.active').forEach(el => el.classList.remove('active'));
    document.querySelectorAll(`#docView [data-cmid="${cmid}"], #docView [data-cmids~="${cmid}"]`).forEach(el => el.classList.add('active'));
  }
  function scrollToComment(cmid){
    const target = renderedComments.find(c => c.cmid === cmid);
    if(target && !document.querySelector(`#cmList .cm-card[data-cmid="${cmid}"]`)){
      activeFilter = target.confidence === 'low' && activeFilter !== null ? commentCategoryKey('low', '低置信度') : null;
      activeLowFilter = null;
      renderComments(renderedComments);
    }
    const cm = document.querySelector(`#cmList .cm-card[data-cmid="${cmid}"]`);
    const hl = document.querySelector(`#docView [data-cmid="${cmid}"], #docView [data-cmids~="${cmid}"]`);
    activateHl(cmid);
    const lowSection = cm?.closest('.cm-low-confidence');
    if(lowSection){ lowConfidenceOpen = true; lowSection.open = true; }
    if(cm) cm.scrollIntoView({ block:'center', behavior:window.CitationMotion?.scrollBehavior()||'instant' });
    if(cm) flashEl(cm, 'flash-cm');
    if(hl) flashEl(hl, 'flash-hl');
  }
  function scrollToHighlight(cmid){
    rememberReadingPosition();
    document.querySelectorAll('#docView .reference-location-underline').forEach(el => el.classList.remove('reference-location-underline'));
    if(currentSourceType === 'pdf' && pdfViewer){
      pdfViewer.locate(commentSourceAnchors.get(cmid));
      const pdfComment = document.querySelector(`#cmList .cm-card[data-cmid="${cmid}"]`);
      if(pdfComment) flashEl(pdfComment, 'flash-cm');
      return;
    }
    const hl = document.querySelector(`#docView [data-cmid="${cmid}"], #docView [data-cmids~="${cmid}"]`);
    const cm = document.querySelector(`#cmList .cm-card[data-cmid="${cmid}"]`);
    activateHl(cmid);
    if(hl) hl.scrollIntoView({ block:'center', behavior:window.CitationMotion?.scrollBehavior()||'instant' });
    if(hl) flashEl(hl, 'flash-hl');
    if(cm) flashEl(cm, 'flash-cm');
  }

  async function scrollToComparison(cmid, button){
    document.querySelectorAll('#docView .reference-location-underline').forEach(el => el.classList.remove('reference-location-underline'));
    if(button.dataset.comparisonTarget === 'body'){
      scrollToHighlight(cmid);
      return;
    }
    const index = Number(button.dataset.referenceIndex);
    const comment = renderedComments.find(c => c.cmid === cmid);
    if(!Number.isInteger(index) || !comment?.comparison?.references?.some(ref => ref.index === index)) return;
    const nearby = comment.comparison.kind === 'reference-list';
    rememberReadingPosition();
    if(currentSourceType === 'pdf' && pdfViewer){
      const block = getReferenceBlocks()[index];
      const anchor = anchorFromBlock(block, index) || (block?.page ? { page:block.page } : null);
      if(!anchor){ showImportMsg('err', '未能在 PDF 原文中定位该参考文献。'); return; }
      await pdfViewer.locate(nearby ? { ...anchor, decoration:'underline' } : anchor);
      return;
    }
    const reference = currentSourceType === 'word' && currentDocxBytes
      ? document.querySelector(`#docxSourceView [data-reference-index="${index}"]`)
      : document.querySelector(`#docRefs [data-reference-index="${index}"]`);
    if(!reference){ showImportMsg('err', '未能在原文中定位该参考文献。'); return; }
    document.querySelectorAll('#docView .hl.active').forEach(el => el.classList.remove('active'));
    reference.scrollIntoView({ block:'center', behavior:window.CitationMotion?.scrollBehavior()||'instant' });
    if(nearby) reference.classList.add('reference-location-underline');
    flashEl(reference, 'flash-hl');
  }

  // 当前分类筛选：null 显示全部；否则为 color + '\u0000' + tag
  let activeFilter = null;
  let activeScopeFilter = 'all';
  let activeLowFilter = null;
  let lowConfidenceOpen = false;
  let renderedComments = [];
  // 置信度与问题分类分别保存，分类忽略仅影响同一置信度区域。
  function commentClassificationKey(comment){
    const category = commentCategoryKey(comment.color, comment.tag);
    return comment.confidence === 'low' ? 'low\u0000' + category : category;
  }
  // 颜色主分类展示顺序（缺失→不匹配→样式→未被引用→格式）
  const CATEGORY_COLOR_ORDER = ['missing', 'mismatch', 'style', 'unused', 'format'];
  function catSort(a, b){
    const ai = CATEGORY_COLOR_ORDER.indexOf(a.color);
    const bi = CATEGORY_COLOR_ORDER.indexOf(b.color);
    const ci = (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    if(ci !== 0) return ci;
    return (a.tag || '').localeCompare(b.tag || '', 'zh');
  }

  function renderComments(comments){
    const list=document.getElementById('cmList'),focused=list.contains(document.activeElement)?document.activeElement.dataset.filterKey:null;
    try{renderCommentList(comments);}finally{
      updateResultControls();window.CitationI18n?.translateDOM(list);
      if(focused){const target=[...list.querySelectorAll('[data-filter-key]')].find(node=>node.dataset.filterKey===focused);(target||list.querySelector('[data-filter-key]'))?.focus({preventScroll:true});}
    }
  }
  function renderCommentList(comments){
    for(const c of comments)c.issueScope=c.cmid?.startsWith('f')||c.cmid?.startsWith('l')||c.cmid?.startsWith('y')&&!c.check?'format':'basic';
    renderedComments = comments;
    const list = document.getElementById('cmList');
    list.innerHTML = '';
    commentSourceAnchors.clear();
    comments.forEach(comment => { if(comment.cmid && comment.sourceAnchor) commentSourceAnchors.set(comment.cmid, comment.sourceAnchor); });
    // 可见批注 = 既不「忽略」也不「已解决(隐藏)」；已解决但重新显示的照常计入
    const visible = comments.filter(c => {
      const s = commentStatus(c.cmid);
      return s !== 'ignored' && s !== 'resolved-hidden';
    });
    const scopeBar=document.createElement('div');scopeBar.className='cm-scope-filter';scopeBar.setAttribute('role','group');scopeBar.setAttribute('aria-label','检查范围');
    if(!resultScopes.includes(activeScopeFilter))activeScopeFilter='all';
    const scopeLabel=document.createElement('span');scopeLabel.className='cm-filter-label';scopeLabel.textContent='检查范围';scopeBar.append(scopeLabel);
    scopeBar.hidden=resultScopes.length<2;
    for(const [scope,label] of [['all','全部'],['basic','引用一致性检查'],['format','引用格式检查']]){
      if(scope!=='all'&&!resultScopes.includes(scope))continue;
      const button=document.createElement('button');button.type='button';button.textContent=scope==='basic'?'一致性':scope==='format'?'格式':label;button.dataset.issueScope=scope;button.dataset.filterKey='scope:'+scope;button.setAttribute('aria-pressed',String(activeScopeFilter===scope));
      button.addEventListener('click',()=>{activeScopeFilter=scope;activeFilter=null;activeLowFilter=null;renderComments(comments);});scopeBar.append(button);
    }
    list.append(scopeBar);
    const scopedVisible=visible.filter(c=>activeScopeFilter==='all'||c.issueScope===activeScopeFilter);
    const primaryVisible = scopedVisible.filter(c => c.confidence !== 'low');
    const lowVisible = scopedVisible.filter(c => c.confidence === 'low');
    document.getElementById('cmCount').textContent = String(primaryVisible.length);

    if(scopedVisible.length === 0){
      const empty = document.createElement('div');
      empty.className = 'cm-empty';
      empty.textContent = visible.length ? '当前范围没有待处理问题。' : comments.length ? '本次问题已全部解决或忽略。' : '未发现高频问题，仍需人工核对';
      list.appendChild(empty);
      if(reviewContext&&reviewModel)window.CitationReviewEditor?.render({context:reviewContext,model:reviewModel,comments,onChange:()=>runCheck()});
      return;
    }

    // 按「颜色主分类 + 具体标签」归集，使汇总与卡片上的 tag 完全一致；
    // 例如 mismatch 下会细分出「作者不匹配」「年份不匹配」等具体分类。
    const catMap = new Map();
    for(const c of primaryVisible){
      const color = c.color || 'format';
      const tag = c.tag || '格式问题';
      const key = commentCategoryKey(color, tag);
      if(!catMap.has(key)) catMap.set(key, { color, tag, count: 0 });
      catMap.get(key).count++;
    }
    if(lowVisible.length) catMap.set(commentCategoryKey('low', '低置信度'), { color:'low', tag:'低置信度', count:lowVisible.length });
    if(activeFilter !== null && !catMap.has(activeFilter)) activeFilter = null;
    const cats = [...catMap.values()].sort(catSort);

    const summary = document.createElement('div');
    summary.className = 'cm-summary';summary.setAttribute('role','group');summary.setAttribute('aria-label','问题类型');
    // 最前面固定「全部」，其余为各分类；点击某分类仅显示该类条目
    summary.innerHTML = '<span class="cm-filter-label">问题类型</span><button type="button" class="cm-stat cm-chip' + (activeFilter === null ? ' active' : '') + '" data-all="1" aria-pressed="'+(activeFilter === null)+'"><span class="dot"></span>全部 <b>' + primaryVisible.length + '</b></button>'
      + cats.map(c => {
          const key = commentCategoryKey(c.color, c.tag);
          const activeCls = activeFilter === key ? ' active' : '';
          return `<button type="button" class="cm-stat cm-chip${activeCls}" data-color="${c.color}" data-tag="${escapeHtml(c.tag)}" aria-pressed="${activeFilter===key}"><span class="dot ${c.color}"></span>${escapeHtml(c.tag)} <b>${c.count}</b></button>`;
        }).join('');
    summary.querySelectorAll('.cm-chip').forEach(chip => {
      chip.dataset.filterKey='type:'+(chip.hasAttribute('data-all')?'all':encodeURIComponent(commentCategoryKey(chip.dataset.color,chip.dataset.tag)));
      chip.addEventListener('click', () => {
        if(chip.getAttribute('data-all') === '1'){
          activeFilter = null;
        } else {
          const key = chip.getAttribute('data-color') + '\u0000' + chip.getAttribute('data-tag');
          activeFilter = activeFilter === key ? null : key;
        }
        renderComments(comments);
      });
    });
    list.appendChild(summary);

    if(!primaryVisible.length && activeFilter === null){
      const empty = document.createElement('div');
      empty.className = 'cm-empty';
      empty.textContent = '未发现高频问题，仍需人工核对';
      list.appendChild(empty);
    }
    let lowSection = null;
    if(lowVisible.length && (activeFilter === null || activeFilter === commentCategoryKey('low', '低置信度'))){
      lowSection = document.createElement('details');
      lowSection.className = 'cm-low-confidence';
      lowSection.open = lowConfidenceOpen || activeFilter === commentCategoryKey('low', '低置信度');
      lowSection.innerHTML = `<summary>低置信度 <b>${lowVisible.length}</b><span>待人工核对</span></summary>`;
      lowSection.addEventListener('toggle', () => { lowConfidenceOpen = lowSection.open; });
      const lowCategories = new Map();
      for(const c of lowVisible){
        const key = commentCategoryKey(c.color, c.tag);
        if(!lowCategories.has(key)) lowCategories.set(key, { color:c.color, tag:c.tag, count:0 });
        lowCategories.get(key).count++;
      }
      if(activeLowFilter !== null && !lowCategories.has(activeLowFilter)) activeLowFilter = null;
      const lowSummary = document.createElement('div');
      lowSummary.className = 'cm-summary cm-low-summary';lowSummary.setAttribute('role','group');lowSummary.setAttribute('aria-label','低置信度问题类型');
      lowSummary.innerHTML = `<button type="button" class="cm-stat cm-chip${activeLowFilter === null ? ' active' : ''}" data-all="1" aria-pressed="${activeLowFilter === null}">全部 <b>${lowVisible.length}</b></button>`
        + [...lowCategories.values()].sort(catSort).map(c => {
          const active = activeLowFilter === commentCategoryKey(c.color, c.tag);
          return `<button type="button" class="cm-stat cm-chip${active ? ' active' : ''}" data-color="${escapeHtml(c.color)}" data-tag="${escapeHtml(c.tag)}" aria-pressed="${active}">${escapeHtml(c.tag)} <b>${c.count}</b></button>`;
        }).join('');
      lowSummary.querySelectorAll('.cm-chip').forEach(chip => {
        chip.dataset.filterKey='low:'+(chip.hasAttribute('data-all')?'all':encodeURIComponent(commentCategoryKey(chip.dataset.color,chip.dataset.tag)));
        chip.addEventListener('click', () => {
          const key = chip.getAttribute('data-all') === '1' ? null : commentCategoryKey(chip.getAttribute('data-color'), chip.getAttribute('data-tag'));
          activeLowFilter = activeLowFilter === key ? null : key;
          lowConfidenceOpen = true;
          renderComments(comments);
        });
      });
      lowSection.appendChild(lowSummary);
      list.appendChild(lowSection);
    }

    for(const c of comments){
      if(activeScopeFilter!=='all'&&c.issueScope!==activeScopeFilter)continue;
      const st = commentStatus(c.cmid);
      if(st === 'ignored') continue;
      if(activeFilter){
        const key = c.confidence === 'low' ? commentCategoryKey('low', '低置信度') : commentCategoryKey(c.color, c.tag);
        if(key !== activeFilter) continue;
      }
      if(c.confidence === 'low' && activeLowFilter !== null && commentCategoryKey(c.color, c.tag) !== activeLowFilter) continue;
      const card = document.createElement('div');
      const displayColor = c.confidence === 'low' ? 'low' : c.color;
      let cls = 'cm-card c-' + displayColor;
      const resolved = isResolved(st);
      if(resolved) cls += ' cm-resolved';
      if(st === 'resolved-hidden') cls += ' cm-hidden';
      card.className = cls;
      card.dataset.cmid = c.cmid;
      const quoteHtml = (c.quoteHtml != null) ? c.quoteHtml : escapeHtml(c.quote);
      card.innerHTML = `
        <div class="cm-head">
          <div class="cm-meta">
          <span class="cm-tag tag-${displayColor}"${c.literal?' translate="no"':''}>${escapeHtml(c.tag)}</span>
          ${c.page ? `<span class="cm-source-page">${currentSourceType === 'word' ? '推测第' : '原文第'} ${c.page} 页</span>` : ''}
          ${c.count ? `<span class="cm-count2" title="出现 ${c.count} 次" aria-label="出现 ${c.count} 次"><span aria-hidden="true" translate="no">×${c.count}</span></span>` : ''}
          ${resolved ? `<span class="cm-badge-resolved">✓ 已解决</span>` : ''}
          </div>
          <button type="button" class="cm-copy" data-cmid="${c.cmid}" title="复制该卡片内容" aria-label="复制该卡片内容">⧉</button>
        </div>
        <div class="cm-quote">${quoteHtml}</div>
        <div class="cm-desc"${c.literal?' translate="no"':''}>${c.desc}${c.searchQuery ? `<span class="citation-diff-key cm-search-key">在全文中搜索：<button type="button" class="citation-diff citation-diff-body citation-diff-jump cm-search-source" title="在原文中搜索 ${escapeHtml(c.searchQuery)}">${escapeHtml(c.searchQuery)}</button></span>` : ''}</div>
        <div class="basis-entry-row">
          <button type="button" class="cm-basis basis-help" data-cmid="${c.cmid}" aria-haspopup="dialog"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M7.9 7.5a2.1 2.1 0 0 1 4.2 0c0 1.5-2.1 1.5-2.1 3"/><path d="M10 13.5v.5"/></svg><span>判定依据</span></button>
        </div>
        <div class="cm-foot">
          <div class="cm-actions">
            <button type="button" class="cm-act cm-resolve" data-cmid="${c.cmid}">${resolved ? '收起' : '标记已解决'}</button>
            <details class="cm-more">
              <summary class="cm-act" aria-label="更多批注操作" title="更多批注操作"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="13" cy="8" r="1"/></svg></summary>
              <div class="cm-more-actions">
                <button type="button" class="cm-act cm-ignore" data-cmid="${c.cmid}">忽略该问题</button>
                <button type="button" class="cm-act cm-ignore-category" data-cmid="${c.cmid}" title="本次不再提醒该分类下的问题">忽略此类问题</button>
              </div>
            </details>
          </div>
        </div>`;
      if(c.confidence === 'low') lowSection?.appendChild(card);
      else list.insertBefore(card, lowSection);
    }
    if(reviewContext&&reviewModel)window.CitationReviewEditor?.render({context:reviewContext,model:reviewModel,comments,onChange:()=>runCheck()});
  }

  // ==================================================================
  // 批注状态：open / resolved-hidden / resolved-shown / ignored
  // cmid 仅控制本页展开状态；持久判断使用文档与问题内容键。
  // ==================================================================
  const commentState = new Map();
  let commentUndo=null;
  function clearCommentUndo(){commentUndo=null;document.getElementById('commentActionFeedback')?.remove();}
  function offerCommentUndo(message,undo){
    clearCommentUndo();
    const generation=documentGeneration,key=reviewContext?.key;
    commentUndo={generation,key,undo};
    const feedback=document.createElement('div');feedback.id='commentActionFeedback';feedback.className='cm-action-feedback';
    const status=document.createElement('span');status.setAttribute('role','status');status.textContent=message;
    const button=document.createElement('button');button.type='button';button.className='cm-act';button.textContent='撤销';
    button.addEventListener('click',()=>{
      const pending=commentUndo;
      if(reviewResultsState!=='current'||!pending||pending.generation!==documentGeneration||pending.key!==reviewContext?.key){clearCommentUndo();return;}
      const saved=pending.undo();clearCommentUndo();
      if(saved===null)return;
      if(saved===false)showImportMsg('warn','撤销暂存失败，关闭页面后可能丢失。',0);
      runCheck().then(()=>document.querySelector('#cmList .cm-resolve')?.focus({preventScroll:true}));
    });
    feedback.append(status,button);document.getElementById('cmList').before(feedback);
    button.focus({preventScroll:true});
  }
  function changeCommentStatus(ids,status,message){
    if(reviewResultsState!=='current')return;
    const previous=ids.map(id=>[id,commentState.get(id)]),entries=ids.flatMap(id=>reviewIssueEntries.get(id)||[]);
    const change=reviewContext&&entries.length?reviewContext.changeStatus(entries,status):null;
    for(const id of ids)commentState.set(id,status==='resolved'?'resolved-hidden':status);
    if(change?.saved===false)showImportMsg('warn','复核记录暂存失败，本次判断仅保留在内存中。',0);
    offerCommentUndo(message,()=>{
      const saved=change?change.undo():true;if(saved===null)return null;
      for(const [id,state]of previous){if(state===undefined)commentState.delete(id);else commentState.set(id,state);}
      return saved;
    });
    runCheck();
  }
  let reviewContext=null,reviewModel=null,reviewSourceBody='';
  const reviewIssueEntries=new Map();
  function isResolved(st){ return st === 'resolved-hidden' || st === 'resolved-shown'; }
  const commentCategories = new Map();
  function commentCategoryKey(color, tag){ return (color || 'format') + '\u0000' + (tag || '格式问题'); }
  function commentStatus(cmid){
    const entries=reviewIssueEntries.get(cmid);
    if(reviewContext&&entries?.length){
      const states=entries.map(x=>reviewContext.state(x.id).status);
      if(states.every(s=>s==='ignored'))return 'ignored';
      if(states.every(s=>s==='resolved'||s==='ignored'))return commentState.get(cmid)==='resolved-shown'?'resolved-shown':'resolved-hidden';
      return 'open';
    }
    return commentState.get(cmid) || 'open';
  }
  function resetIgnoredCategories(){
    clearCommentUndo();
    commentCategories.clear();
    activeFilter = null;
    activeScopeFilter = 'all';
    activeLowFilter = null;
    lowConfidenceOpen = false;
    // Keep the previous source model readable until the new result replaces it.
  }
  function startCheck(){
    resetIgnoredCategories();
    return runCheck();
  }

  // The unified reviewer always retains the complete original document.
  const checkMode = 'full';

  function resolveToggle(cmid){
    if(reviewResultsState!=='current')return;
    const st = commentStatus(cmid);
    if(st === 'open'){changeCommentStatus([cmid],'resolved','已标记为已解决');return;}
    else if(st === 'resolved-hidden') commentState.set(cmid, 'resolved-shown');
    else if(st === 'resolved-shown') commentState.set(cmid, 'resolved-hidden');
    else return; // ignored：忽略的项不再处理
    runCheck();
  }
  function ignoreComment(cmid){
    changeCommentStatus([cmid],'ignored','已忽略该问题');
  }
  function ignoreCommentCategory(cmid){
    const category = commentCategories.get(cmid);
    if(!category) return;
    const ids=[...commentCategories].filter(([,value])=>value===category).map(([id])=>id);
    changeCommentStatus(ids,'ignored','已忽略此类问题');
  }
  function revealFromGreen(cmid){
    if(reviewResultsState!=='current'){scrollToComment(cmid);return;}
    const st = commentStatus(cmid);
    if(isResolved(st)){
      commentState.set(cmid, 'resolved-shown');
      runCheck();
      setTimeout(() => scrollToComment(cmid), 40);
    } else {
      scrollToComment(cmid);
    }
  }

  async function exportCurrentIssues(fileFormat){
    const button=document.getElementById('btnExportIssues'),generation=documentGeneration;
    if(button.disabled)return;button.disabled=true;
    try{
      let pending;do{pending=latestReviewCheck;await pending;}while(pending!==latestReviewCheck);
      if(generation!==documentGeneration||exportCheckSerial!==checkSerial)throw new Error('请等待本次检查完成后再导出。');
      const text=window.CitationReviewExport.plainText,rich=window.CitationReviewExport.textRuns;
      const items=renderedComments.map(c=>{
        const status=commentStatus(c.cmid),descRuns=rich(c.desc),quoteRuns=rich(c.quoteHtml||escapeHtml(c.quote));
        return {...(c.literal?{literal:true}:{}),...(c.literalDescription?{literalDescription:true}:{}),tag:c.tag||'问题',quote:c.quote||text(c.quoteHtml),desc:descRuns.map(run=>run.text).join(''),descRuns,quoteRuns,page:c.page||null,confidence:c.confidence,
          reviewStatus:status==='ignored'?'ignored':isResolved(status)?'resolved':'open',
          reviewNote:[...new Set((c.reviewEntries||[]).map(e=>reviewContext?.state(e.id).note).filter(Boolean))].join('\n')};
      });
      const rules=window.CitationRuleRuntime.current(),format=!window.CitationReview.basicEnabled(rules.choice);
      const snapshot={reportScope:format?'format':'full',fileName:document.getElementById('fileName')?.title||'',ruleName:rules.profile.name,generatedAt:new Date().toLocaleString(window.CitationI18n.locale),generatedAtISO:new Date().toISOString(),locale:window.CitationI18n.locale,
        refCount:reviewContext?.blocks.length||0,verificationIncluded:false,verification:[],distribution:[],
        local:{fullIssues:format?[]:items,formatIssues:format?items:[],citations:[],reviewOptions:rules.choice,ruleID:rules.profile.id,formatSummary:lastFormatSummary}};
      if(window.CitationDesktop){
        const result=await (fileFormat==='docx'?window.CitationDesktop.exportReportWord(snapshot):window.CitationDesktop.exportReportPdf(snapshot));
        if(generation!==documentGeneration)return;
        if(result.ok)showImportMsg('ok','批注清单已导出：'+result.path);else if(!result.canceled)throw new Error(result.message||'无法保存文件。');
      }else if(fileFormat==='docx'){
        const bytes=await window.CitationReviewExport.createDocx(snapshot);
        if(generation!==documentGeneration)return;
        const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})),link=document.createElement('a');
        link.href=url;link.download=(snapshot.fileName?snapshot.fileName.replace(/\.(?:pdf|docx)$/i,'')+'-':'')+window.CitationReviewExport.title(snapshot)+'.docx';
        document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      }else{
        window.CitationReviewExport.prepare(snapshot);
        await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        if(generation!==documentGeneration){window.CitationReviewExport.clear();return;}
        window.print();
      }
    }catch(error){window.CitationReviewExport?.clear();showImportMsg('err','导出失败：'+error.message);}
    finally{if(generation===documentGeneration)button.disabled=exportCheckSerial<0;}
  }
  document.getElementById('btnExportIssues')?.addEventListener('click',async()=>{const format=await window.CitationReviewExport.chooseFormat();if(format)await exportCurrentIssues(format);});

  // ==================================================================
  // 主检测流程（计算 + 构建文档与批注）
  // ==================================================================
  let checkSerial = 0;
  let lastReviewSnapshot=null;
  function runCheck(prepared=completedReview){
    if(window.CitationReview?.anyEnabled?.()===false){showImportMsg('warn','请选择至少一项检查。');return Promise.resolve(false);}
    if(window.CitationReviewActions?.dirty){commentState.clear();resetIgnoredCategories();}
    const action=window.CitationReviewActions?.begin();
    setResultState('working');
    document.getElementById('btnExportIssues').disabled=true;
    const pending=runReviewCheck(prepared),serial=checkSerial;
    latestReviewCheck=pending.then(success=>{if(serial===checkSerial)setResultState(success===true?'current':'error');window.CitationReviewActions?.finish(action,success===true);return success;},error=>{
      if(serial===checkSerial)setResultState('error');
      window.CitationReviewActions?.finish(action,false);
      if(error.name!=='AbortError')showImportMsg('err','检查失败：'+error.message);
      return false;
    });
    return latestReviewCheck;
  }
  async function runReviewCheck(prepared){
    lastReviewSnapshot=null;lastFormatSummary=null;document.getElementById('reviewFormatSummary')?.remove();
    const serial = ++checkSerial;
    try { await window.CitationRuleRuntime.ready; } catch(error) { showImportMsg("err", error.message); return; }
    if (serial !== checkSerial) return;
    const rules = window.CitationRuleRuntime.current();
    sourceSearchSerial++;
    clearSourceSearchMarks();
    const body = document.getElementById('txtBody').value;
    const hasBody=Boolean(body.trim()),basic=window.CitationReview.basicEnabled?.(rules.choice)??true;
    const refOnly=!hasBody||(!basic&&!window.CitationReview.enabled('inText',rules.choice));
    const bodyNorm = body.replace(/\r\n/g, "\n");
    const originalRefBlocks=getReferenceBlocks();
    reviewContext=window.CitationReviewSession?.context(bodyNorm,originalRefBlocks)||null;
    const refBlocks=reviewContext?.blocks||originalRefBlocks;
    const globalItalic = refBlocks.some(b => b.italics && b.italics.length > 0);

    const options={bodyBlocks:reviewContext?.bodyBlocks(lastBodyParagraphs||[])||lastBodyParagraphs||[],ruleVersion:rules.profile?.version,sourceID:currentDocumentIdentity?.sourceID,manualDecisions:reviewContext?.citationDecisions||[]};
    const reused=!refOnly&&prepared&&prepared.signature===window.CitationAnalysis?.signature?.(bodyNorm,refBlocks,options)?structuredClone(prepared):null;
    analysisStatus(reused?'正在显示已完成的审查结果…':refOnly?'条目拆分完成 · 正在检查参考文献格式':'条目拆分完成 · 正在识别正文引用与分析对应关系');
    let consistency;
    try{
      consistency=reused?reused.analysis:refOnly?{refs:refBlocks.map((block,index)=>window.CitationConsistency.parseReference(block,index)),citations:[],issues:[],usedIDs:[],possibleIDs:[]}:window.CitationAnalysis?await window.CitationAnalysis.analyze(bodyNorm,refBlocks,options,{scope:'review'}):window.CitationConsistency.analyze(bodyNorm,refBlocks,options);
    }catch(error){if(serial===checkSerial&&error.name!=='AbortError')analysisStatus('本地分析失败：'+error.message);return;}
    if(serial!==checkSerial||!rules.isCurrent())return;
    reviewModel=consistency;
    if(!refOnly)window.CitationReview.showSystem(consistency.system);
    const parsedRefs = consistency.refs;
    const rawCites = consistency.citations;
    const basicIssues = hasBody&&basic?rules.consistencyIssues(consistency.issues,rawCites,parsedRefs):[];
    const missingCites = basicIssues.filter(x => x.check === 'missing').map(x => ({ ...x, raw:x.quote, key:x.quote }));
    const unusedRefs = basicIssues.filter(x => x.check === 'unused').map(x => ({ ...parsedRefs[x.referenceIndex], unusedDescription:x.desc, confidence:x.confidence }));
    const countByKey = new Map();
    rawCites.forEach(c => countByKey.set(c.raw, (countByKey.get(c.raw) || 0) + 1));
    try { if(!reused)await rules.prepare(refBlocks, rawCites,{body:bodyNorm,bodyBlocks:lastBodyParagraphs||[]}); } catch(error) { if(serial === checkSerial&&error.name!=='AbortError') showImportMsg('err', error.message); return; }
    if(serial !== checkSerial || !rules.isCurrent()) return;

    const formatByIdx = new Map();
    refBlocks.forEach((b, i) => {
      const { type, issues } = reused?reused.referenceResults[i]:rules.lintReference(b, globalItalic, i);
      if(issues && issues.length) formatByIdx.set(i, { type, issues });
    });

    // ---- 参考文献列表：字母顺序检查（APA 要求按作者姓氏 A–Z 排列）----
    const prByIdx = new Map();
    parsedRefs.forEach(pr => prByIdx.set(pr._idx, pr));
    for(let i = 1; i < refBlocks.length; i++){
      const prev = prByIdx.get(i - 1);
      const cur  = prByIdx.get(i);
      if(!prev || !cur) continue;                 // 跳过无法解析的条目
      if(reused?reused.orderIndices.includes(i):rules.compare(cur, prev) < 0){   // 当前条目按字母应排在前一条之前 → 顺序错误
        if(!formatByIdx.has(i)) formatByIdx.set(i, { type: '参考文献列表', issues: [] });
        formatByIdx.get(i).issues.push(issue('warn',
          `参考文献未按当前规则顺序排列：该条目（${refLabel(cur)}）应排在「${refLabel(prev)}」之前。`,
          '字母顺序',rules.orderSections?.(cur,prev)||[]));
      }
    }
    // Split uncertain hints from actionable formatting issues, including mixed entries.
    formatByIdx.forEach(fmt => {
      fmt.lowIssues = fmt.issues.filter(it => it.confidence === 'low');
      fmt.issues = fmt.issues.filter(it => it.confidence !== 'low');
    });

    // ---- In-Text 精细检测（移植自加载项 APA7：不匹配 / 结构 / 样式）----
    // 注意：detectInTextMismatches 的「引用缺失」分支与上方 missingCites 统一处理重复，故跳过；
    // 只保留更精细的「作者不匹配 / 年份不匹配 / 作者与年份不匹配」等。
    // 仅检测参考文献模式下跳过全部 In-Text 检测。
    const inTextComments = basicIssues.filter(x => !['missing','unused'].includes(x.check)).map(x => {
      const comparison = window.CitationConsistency?.renderIssueComparison(x);
      return {
        ...x, desc:comparison?.descHtml ?? escapeHtml(x.desc),
        ...(comparison ? { quoteHtml:comparison.quoteHtml } : {}),
        ...(x.referenceIndex != null ? { quoteHtml:refBlocks[x.referenceIndex].html || escapeHtml(x.quote), page:refBlocks[x.referenceIndex].page || null, sourceAnchor:anchorFromBlock(refBlocks[x.referenceIndex], x.referenceIndex) } : {})
      };
    });
    if(!refOnly){
      for(const cm of reused?reused.structural:rules.structural(rawCites, parsedRefs)){
        inTextComments.push(cm);
      }
      for(const cm of reused?reused.style:rules.style(rawCites, parsedRefs)){
        inTextComments.push(cm);
      }
    }

    // 每次重算都建立当前批注与分类的对应关系，供卡片和原文高亮共同使用。
    commentCategories.clear();
    reviewIssueEntries.clear();
    const entriesFor=(items,kind)=>reviewContext?items.map(item=>({id:reviewContext.issueKey(item,kind,kind==='format'?rules.referenceProfile?.(refBlocks[item.referenceIndex],item.referenceIndex)||rules.profile:rules.profile),tag:item.meta||item.tag||item.label||'格式问题',quote:item.quote||item.raw||refBlocks[item.referenceIndex]?.text||''})):[];
    missingCites.forEach((cite,i)=>reviewIssueEntries.set('m'+i,entriesFor([cite],'full')));
    inTextComments.forEach((cm,i)=>reviewIssueEntries.set('y'+i,entriesFor([cm],'full')));
    unusedRefs.forEach(ref=>reviewIssueEntries.set('u'+ref._idx,entriesFor(basicIssues.filter(x=>x.check==='unused'&&x.referenceIndex===ref._idx),'full')));
    formatByIdx.forEach((fmt,i)=>{for(const [prefix,items] of [['f',fmt.issues],['l',fmt.lowIssues]])reviewIssueEntries.set(prefix+i,entriesFor(items.map(x=>({...x,referenceIndex:i})),'format'));});
    missingCites.forEach((cite, i) => commentCategories.set('m' + i, commentCategoryKey('missing', '引用缺失')));
    inTextComments.forEach((cm, i) => {
      cm.cmid = 'y' + i;
      commentCategories.set(cm.cmid, commentClassificationKey(cm));
    });
    unusedRefs.forEach(ref => commentCategories.set('u' + ref._idx, commentClassificationKey({ color:'unused', tag:'未被引用', confidence:ref.confidence })));
    formatByIdx.forEach((fmt, i) => {
      if(fmt.issues.length) commentCategories.set('f' + i, commentCategoryKey('format', '格式问题'));
      if(fmt.lowIssues.length) commentCategories.set('l' + i, commentClassificationKey({ color:'format', tag:'格式问题', confidence:'low' }));
    });

    // ---- 左侧文档：正文（带高亮） ----
    const bodyRanges = [];
    missingCites.forEach((cite, i) => {
      if(cite.start != null){
        const id = 'm' + i;
        if(commentStatus(id) === 'ignored') return;
        const cls = isResolved(commentStatus(id)) ? 'hl-resolved' : 'hl-missing';
        for(const [s,e] of cite.sourceRanges || [[cite.start,cite.end]]) bodyRanges.push({ s, e, cls, id, tip: '引用缺失：未在参考文献中找到' });
      }
    });
    inTextComments.forEach((cm, i) => {
      if(cm.start != null){
        if(commentStatus(cm.cmid) === 'ignored') return;
        const hlCls = cm.confidence === 'low' ? 'hl-low' : cm.color === 'style' ? 'hl-style' : 'hl-mismatch';
        const cls = isResolved(commentStatus(cm.cmid)) ? 'hl-resolved' : hlCls;
        for(const [s,e] of cm.sourceRanges || [[cm.start,cm.end]]) bodyRanges.push({ s, e, cls, id: cm.cmid, tip: cm.tag });
      }
    });
    const docBodyEl = document.getElementById('docBody');
    if(refOnly){
      // 仅检测参考文献：隐藏正文（含文中引用），仅展示参考文献列表
      docBodyEl.innerHTML = '';
      docBodyEl.hidden = true;
    } else {
      docBodyEl.hidden = false;
      const bodyPageHtml = (bodyNorm.trim() && lastBodyParagraphs) ? renderBodyHtml(bodyNorm, bodyRanges, lastBodyParagraphs) : null;
      docBodyEl.innerHTML = bodyNorm.trim()
        ? (bodyPageHtml != null ? bodyPageHtml : buildHighlightedHtml(bodyNorm, bodyRanges))
        : '<span class="doc-empty">（正文为空，请返回编辑视图粘贴正文后再检测。）</span>';
    }

    const scopeStatus=document.getElementById('reviewScopeStatus')||document.createElement('p');
    scopeStatus.id='reviewScopeStatus';scopeStatus.className='review-format-summary';scopeStatus.setAttribute('role','status');scopeStatus.setAttribute('data-i18n-source','');
    const scopeText=[!basic?'引用一致性检查未执行。':'',(window.CitationReview.formatEnabled?.(rules.choice)??true)&&!hasBody?'本次仅检查参考文献格式。':''].filter(Boolean).join(' ');
    scopeStatus.textContent=window.CitationI18n?.text(scopeText)||scopeText;scopeStatus.hidden=!scopeText;
    (document.getElementById('reviewSettingsPanel')||document.querySelector('.review-detail-header'))?.append(scopeStatus);
    lastFormatSummary=rules.formatSummary(refBlocks);
    if(lastFormatSummary){
      const summary=document.createElement('p');summary.id='reviewFormatSummary';summary.className='review-format-summary';summary.setAttribute('role','status');summary.setAttribute('translate','no');
      summary.textContent=window.CitationReviewExport.formatSummary(lastFormatSummary,window.CitationI18n.locale);
      document.getElementById('docRefs').before(summary);
    }
    // ---- 左侧文档：参考文献列表（带高亮） ----
    const unusedIdx = new Set(unusedRefs.map(r => r._idx));
    const docRefsEl = document.getElementById('docRefs');
    docRefsEl.classList.toggle('has-reference-labels',parsedRefs.some(r=>r.label));
    docRefsEl.innerHTML = '';
    const comments = [];
    const unusedComments = [];
    const formatComments = [];

    refBlocks.forEach((b, i) => {
      const li = document.createElement('li');
      li.dataset.referenceIndex = String(i);
      if(b.page && b.page > 0) li.dataset.page = b.page; // 原文件页码（状态栏定位用）
      const isUnused = unusedIdx.has(i);
      const unusedRef = isUnused ? unusedRefs.find(r => r._idx === i) : null;
      const fmt = formatByIdx.get(i);
      const hasFormatIssues = !!(fmt && fmt.issues.length);
      const hasLowIssues = !!(fmt && fmt.lowIssues.length);
      const issueIds = [];
      if(isUnused) issueIds.push('u' + i);
      if(hasFormatIssues) issueIds.push('f' + i);
      if(hasLowIssues) issueIds.push('l' + i);

      if(issueIds.length){
        const visibleIssueIds = issueIds.filter(id => commentStatus(id) !== 'ignored');
        const primaryId = visibleIssueIds.find(id => id[0] === 'f') || visibleIssueIds[0];
        li.classList.add('hl');
        li.dataset.cmids = visibleIssueIds.join(' ');
        if(primaryId) li.dataset.cmid = primaryId;
        if(!visibleIssueIds.length){
          li.classList.remove('hl');
          delete li.dataset.cmid;
          delete li.dataset.cmids;
        } else if(visibleIssueIds.every(id => isResolved(commentStatus(id)))){
          li.classList.add('hl-resolved');
          li.classList.remove('hl-unused', 'hl-format', 'hl-low');
        } else {
          li.classList.add(visibleIssueIds.some(id => id[0] === 'f') ? 'hl-format' : visibleIssueIds.some(id => id[0] === 'u') && unusedRef?.confidence !== 'low' ? 'hl-unused' : 'hl-low');
        }

        if(isUnused){
          unusedComments.push({
            cmid: 'u' + i,
            color: 'unused',
            tag: '未被引用',
            confidence: unusedRef?.confidence,
            searchQuery: normalizeSpace(unusedRef?.authors?.[0]?.surname || ''),
            page: b.page || null,
            sourceAnchor: anchorFromBlock(b, i),
            quoteHtml: b.html || escapeHtml(b.text),
            desc: escapeHtml(unusedRef?.unusedDescription || '在已识别的正文中未发现此条引用，请核对。')
          });
        }
        for(const group of [{ issues: fmt?.issues || [], prefix: 'f', color:'format', tag:'格式问题' }, { issues: fmt?.lowIssues || [], prefix: 'l', color:'format', tag:'格式问题' }]){
          if(!group.issues.length) continue;
          const issueHtml = group.issues.slice().sort((a,b) => severityRank(b.severity) - severityRank(a.severity)).map(it => {
            const pill = it.confidence === 'low'
              ? '<span class="cm-pill warn">待核对</span>'
              : it.severity === 'bad'
              ? '<span class="cm-pill bad">错误</span>'
              : it.severity === 'warn'
                ? '<span class="cm-pill warn">警告</span>'
                : '<span class="cm-pill ok">提示</span>';
            return `<div class="cm-issue">${pill}<span${it.literal?' translate="no"':''}>${escapeHtml(it.message)}${typeof apaSourceHtml==='function'?apaSourceHtml(it):''}</span></div>`;
          }).join('');
          formatComments.push({
            cmid: group.prefix + i,literalDescription:group.issues.some(issue=>issue.literal),
            color: group.color,
            tag: group.tag,
            confidence: group.prefix === 'l' ? 'low' : undefined,
            page: b.page || null,
            sourceAnchor: anchorFromBlock(b, i),
            quoteHtml: b.html || escapeHtml(b.text),
            desc: `<div class="cm-issues">${issueHtml}</div>`
          });
        }
      }

      const pageBadge = (b.page && b.page > 0)
        ? `<span class="ref-page" title="原文件页码（依据 Word 分页符估算，可能与实际打印页码略有出入）">p.${b.page}</span>`
        : '';
      li.innerHTML = pageBadge + (b.html || escapeHtml(b.text));
      docRefsEl.appendChild(li);
    });

    // ---- 批注：缺失引用 ----
    missingCites.forEach((cite, i) => {
      const comparison = window.CitationConsistency?.renderIssueComparison(cite);
      comments.push({
        cmid: 'm' + i, color: 'missing', tag: '引用缺失',
        start:cite.start,end:cite.end,
        page: bodyPageAtOffset(bodyNorm, cite.start),
        sourceAnchor: bodySourceAtRange(bodyNorm, cite.start, cite.end, cite.sourceRanges),
        quote: cite.raw, count: countByKey.get(cite.key) || 1,
        comparison: cite.comparison,
        ...(comparison ? { quoteHtml:comparison.quoteHtml } : {}),
        desc: comparison?.descHtml ?? escapeHtml(cite.desc)
      });
    });

    // ---- 批注：In-Text 精细检测（mismatch / style）----
    inTextComments.forEach(c => { if(!c.cmid) c.cmid = 'y' + inTextComments.indexOf(c); if(c.start != null){c.page=bodyPageAtOffset(bodyNorm,c.start);c.sourceAnchor=bodySourceAtRange(bodyNorm,c.start,c.end,c.sourceRanges);} comments.push({...c,issueScope:c.check?'basic':'format',desc:c.desc+(typeof apaSourceHtml==='function'?apaSourceHtml(c):'')}); });

    // ---- 批注：未被引用 ----
    unusedComments.forEach(c => comments.push(c));

    // ---- 批注：参考文献格式问题（放在最后）----
    for(const c of inTextComments)c.issueScope=c.check?'basic':'format';
    formatComments.forEach(c => comments.push(c));

    comments.forEach(c=>{
      c.reviewEntries=reviewIssueEntries.get(c.cmid)||[];
      const prefix=c.cmid[0],index=Number(c.cmid.slice(1)),referenceIndex=['u','f','l'].includes(prefix)?index:c.referenceIndex;
      const sourceIssues=prefix==='m'?[missingCites[index]]:prefix==='u'?basicIssues.filter(x=>x.check==='unused'&&x.referenceIndex===index)
        :prefix==='f'?formatByIdx.get(index)?.issues:prefix==='l'?formatByIdx.get(index)?.lowIssues:[c];
      const plain=window.CitationReviewExport.plainText;
      const basisIssues=(sourceIssues||[]).filter(Boolean).map(x=>({...x,basisDescription:plain(x.basisDescription??x.message??x.desc??'')}));
      const profile=referenceIndex!=null?rules.referenceProfile?.(refBlocks[referenceIndex],referenceIndex)||rules.profile:rules.profile;
      c.basis=window.CitationDecisionBasis?.describe({...basisIssues[0],...c,referenceIndex,
        issueScope:['f','l'].includes(prefix)||prefix==='y'&&!c.check?'format':'basic',
        quote:c.quote||plain(c.quoteHtml),desc:plain(c.desc),basisIssues},
        {refs:parsedRefs,citations:rawCites,blocks:refBlocks,profile});
    });
    exportCheckSerial=serial;
    const exportButton=document.getElementById('btnExportIssues');if(exportButton)exportButton.disabled=false;
    resultScopes=[...(basic?['basic']:[]),...(window.CitationReview.formatEnabled(rules.choice)?['format']:[])];
    renderComments(comments, {});
    if(currentSourceType === 'word' && currentDocxBytes){
      ensureDocxViewer().viewer?.annotate({
        bodyText: bodyNorm,
        citations:consistency.citations,
        bodyParagraphs: lastBodyParagraphs || [],
        bodyRanges,
        referenceBlocks: refBlocks,
        referenceMarks: Array.from(docRefsEl.children).map(li => ({
          id: li.dataset.cmid,
          ids: li.dataset.cmids || '',
          classes: ['hl-unused', 'hl-format', 'hl-low', 'hl-resolved'].filter(cls => li.classList.contains(cls))
        }))
      });
    }

    showReview();
    installCitationReader(consistency,bodyNorm,refBlocks);
    const unconfirmedRegion=Boolean(document.querySelector('#referenceRegionControl.region-unconfirmed'));
    analysisStatus(refOnly?`格式检查完成 · ${refBlocks.length} 条参考文献${unconfirmedRegion?' · 尚未确认参考文献区域，请点击调整手动指定范围':''}`:unconfirmedRegion||!refBlocks.length&&(bodyNorm.trim()||lastBodyParagraphs?.length)
      ? `本地识别完成 · ${consistency.citations.length} 篇次引用 · ${document.getElementById('referenceRegionControl')?'尚未确认参考文献区域，请点击调整手动指定范围':'尚未识别到参考文献，请在编辑区补充文献条目'}`
      : `本地识别完成 · ${consistency.citations.length} 篇次引用 · ${refBlocks.length} 条参考文献（可点击查看对应关系）`,true);
    if(!sourceSearchBar.hidden && sourceSearchInput.value.trim()) searchSource();
    if(window.CitationDesktop){
      const formatIssues=[];formatByIdx.forEach((fmt,index)=>{for(const item of [...fmt.issues,...fmt.lowIssues])formatIssues.push({...item,referenceIndex:index,quote:refBlocks[index].text});});
      const pendingComments=comments.filter(c=>commentStatus(c.cmid)==='open');
      lastReviewSnapshot={summary:{pending:pendingComments.filter(c=>c.confidence!=='low').length,low:pendingComments.filter(c=>c.confidence==='low').length},sourceID:currentDocumentIdentity?.sourceID,parserVersion:window.CitationAnalysis?.VERSION,scope:basic?'full':'format',ruleProfile:rules.profile,reviewOptions:rules.choice,formatSummary:lastFormatSummary,analysis:consistency,formatIssues,generatedAt:new Date().toISOString()};
      window.dispatchEvent(new CustomEvent('cr:review-results',{detail:lastReviewSnapshot}));
    }
    return true;
  }

  // ==================================================================
  // 深度分析（引用频次 / 年份区间 / 期刊出现次数）
  // ==================================================================
  function formatCiteLabel(cite){
    const names = cite.authors.map(a => normalizeSpace(a.surname)).filter(Boolean);
    let label;
    if(names.length === 0) label = (cite.authorsRaw || cite.raw || '');
    else if(cite.etal) label = names[0] + ' et al.';
    else if(names.length === 1) label = names[0];
    else if(names.length === 2) label = names[0] + ' & ' + names[1];
    else label = names[0] + ' et al.';
    const year = cite.year || '';
    return label + (year ? ' (' + year + ')' : '');
  }

  // 取斜体片段（APA 中期刊名通常为斜体；卷号也是斜体，须排除纯数字）
  function italicSegments(text, italics){
    const segs = [];
    for(const [s, e] of (italics || [])){
      const t = (text || "").slice(s, e);
      if(t) segs.push(t);
    }
    return segs;
  }

  // 从 APA 期刊条目中提取期刊名：
  // 1) 优先用导入保留的斜体信息（期刊名是第一个非纯数字的斜体片段）；
  // 2) 回退到「期刊名, 卷(期), 页码」正则。
  // 仅在疑似期刊条目（含卷期/页码/DOI）时才采用斜体法，避免把书名等误判为期刊。
  function extractJournalTitle(text, italics){
    const t = text || "";
    // 书籍判定：年份之后（跳过空白）紧接斜体片段，说明斜体的是书名。
    // APA 中书籍的书名斜体、且位于年份之后；期刊条目斜体的是期刊名，位于文章标题之后。
    // 因此“年份之后立即斜体”视为书籍，不计入期刊。
    const yearEnd = t.match(/\(\s*\d{4}(?:[,\s]+\d{4})*\s*\)\.\s*/);
    if(yearEnd){
      const after = yearEnd.index + yearEnd[0].length;
      const seg = (italics || []).find(([s]) => s >= after);
      if(seg && /^\s*$/.test(t.slice(after, seg[0]))) return null;
    }
    const journalLike = /\b\d+\s*\(\s*\d+\s*\)/.test(t)
      || /\b\d+\s*[–-]\s*\d+\b/.test(t)
      || /doi\.org\//i.test(t)
      || /\b10\.\d{4,9}\//.test(t);
    if(journalLike && italics && italics.length){
      for(const seg of italicSegments(t, italics)){
        const s = normalizeSpace(seg);
        if(s && !/^\d+$/.test(s)) return s;
      }
    }
    const rePages = /\)\.\s+(.+?)\.\s+(.+?),\s+(\d+)(\s*\(\s*\d+\s*\))?,\s+([^\.]+?)\./;
    const reELocator = /\)\.\s+(.+?)\.\s+(.+?),\s+(\d{1,4}),\s*(e\d+|\d{4,}|[A-Za-z]\d{4,})\./;
    const reAdvance = /\)\.\s+(.+?)\.\s+(.+?)\.\s+Advance online publication\./i;
    const m1 = t.match(rePages);
    const m2 = t.match(reELocator);
    const m3 = t.match(reAdvance);
    if(m1) return normalizeSpace(m1[2]);
    if(m2) return normalizeSpace(m2[2]);
    if(m3) return normalizeSpace(m3[2]);
    return null;
  }

  // 把年份集合按区间分桶，区间大小随跨度自适应（1 / 5 / 10 年），返回按起始年升序
  function buildYearBuckets(years){
    if(years.length === 0) return [];
    const min = Math.min(...years);
    const max = Math.max(...years);
    const span = max - min;
    const size = span <= 10 ? 1 : (span <= 30 ? 5 : 10);
    const buckets = new Map();
    for(const y of years){
      const bstart = Math.floor(y / size) * size;
      const label = size === 1 ? String(bstart) : `${bstart}–${bstart + size - 1}`;
      buckets.set(label, (buckets.get(label) || 0) + 1);
    }
    return [...buckets.entries()].map(([label, count]) => ({
      label, count, start: parseInt(label.split('–')[0], 10)
    })).sort((a, b) => a.start - b.start);
  }

  function renderDeepModal(citeList, yearBuckets, journalList, years){
    const body = document.getElementById('deepBody');
    let html = '';

    // ① 文中引用按出现次数排序
    html += '<div class="deep-section">';
    html += '<h3>① 文中引用按出现次数排序</h3>';
    const totalCite = citeList.reduce((s, x) => s + x.count, 0);
    html += `<p class="sub">共识别 ${citeList.length} 个不同引用，总出现 ${totalCite} 次（同一作者+年份合并计数）。</p>`;
    if(citeList.length === 0){
      html += '<div class="deep-empty">未识别到正文中的引用。请先在左侧粘贴正文并运行检测。</div>';
    } else {
      const max = citeList[0].count;
      citeList.forEach((x, i) => {
        const pct = Math.max(6, Math.round(x.count / max * 100));
        html += `<div class="deep-row"><div class="rank">${i + 1}</div>` +
                `<div class="name wide" title="${escapeHtml(x.label)}">${escapeHtml(x.label)}</div>` +
                `<div class="deep-bar"><span style="width:${pct}%"></span></div>` +
                `<div class="count">${x.count}</div></div>`;
      });
    }
    html += '</div>';

    // ② 参考文献年份区间排序
    html += '<div class="deep-section">';
    html += '<h3>② 参考文献年份区间排序</h3>';
    if(years.length === 0){
      html += '<div class="deep-empty">未识别到含有效年份的参考文献。</div>';
    } else {
      const min = Math.min(...years), max = Math.max(...years);
      html += `<p class="sub">共 ${years.length} 条参考文献含有效年份，年份区间为 ${min}–${max}。</p>`;
      const maxC = Math.max(...yearBuckets.map(b => b.count));
      yearBuckets.forEach(b => {
        const pct = Math.max(6, Math.round(b.count / maxC * 100));
        html += `<div class="deep-row"><div class="ylabel">${escapeHtml(b.label)}</div>` +
                `<div class="deep-bar"><span style="width:${pct}%"></span></div>` +
                `<div class="count">${b.count}</div></div>`;
      });
    }
    html += '</div>';

    // ③ 参考文献中期刊名字出现次数排序
    html += '<div class="deep-section">';
    html += '<h3>③ 参考文献中期刊名字出现次数排序</h3>';
    if(journalList.length === 0){
      html += '<div class="deep-empty">未识别到期刊类参考文献。期刊名通常以斜体呈现，或符合「期刊名, 卷(期), 页码」格式。</div>';
    } else {
      const max = journalList[0].count;
      html += `<p class="sub">共识别 ${journalList.length} 种期刊。</p>`;
      journalList.forEach((x, i) => {
        const pct = Math.max(6, Math.round(x.count / max * 100));
        html += `<div class="deep-row"><div class="rank">${i + 1}</div>` +
                `<div class="name wide" title="${escapeHtml(x.name)}">${escapeHtml(x.name)}</div>` +
                `<div class="deep-bar"><span style="width:${pct}%"></span></div>` +
                `<div class="count">${x.count}</div></div>`;
      });
    }
    html += '</div>';

    body.innerHTML = html;
  }

  function showDeepModal(){ document.getElementById('deepModal').hidden = false; }
  function hideDeepModal(){ document.getElementById('deepModal').hidden = true; }

  async function runDeepAnalysis(){
    const generation=documentGeneration,serial=checkSerial,body=(document.getElementById('txtBody')?.value||'').replace(/\r\n/g,'\n'),review=window.CitationReviewSession?.context(body,getReferenceBlocks()),blocks=review?.blocks||getReferenceBlocks(),button=document.getElementById('btnDeep');
    button.disabled=true;
    try{
      const options={bodyBlocks:review?.bodyBlocks(lastBodyParagraphs||[])||lastBodyParagraphs||[],sourceID:currentDocumentIdentity?.sourceID,manualDecisions:review?.citationDecisions||[]};
      const result=window.CitationAnalysis?await window.CitationAnalysis.analyze(body,blocks,options,{scope:'review-distribution'}):window.CitationConsistency.analyze(body,blocks,options);
      if(generation!==documentGeneration||serial!==checkSerial)return;
      const distribution=window.CitationReportEngine.distribution({blocks,parsed:result.refs,citations:result.citations}),years=result.refs.map(ref=>Number(ref.year.match(/\d{4}/)?.[0])).filter(Boolean);
      renderDeepModal(distribution[0].items,buildYearBuckets(years),distribution[2].items.map(item=>({...item,name:item.label})),years);showDeepModal();
    }catch(error){if(error.name!=='AbortError'&&generation===documentGeneration)showImportMsg('err','分布分析失败：'+error.message);}
    finally{button.disabled=false;}
  }

  // ==================================================================
  // 事件绑定
  // ==================================================================
  document.getElementById("btnCheck").addEventListener("click", startCheck);
  document.getElementById("btnDeep").addEventListener("click", runDeepAnalysis);
  document.getElementById("btnDeepClose").addEventListener("click", hideDeepModal);
  document.querySelector("#deepModal .deep-modal-mask").addEventListener("click", hideDeepModal);
  document.getElementById("btnExample").addEventListener("click", () => { fillExample(); startCheck(); });
  document.getElementById("btnClear").addEventListener("click", clearAll);
  function returnHome(clear){
    if(window.parent!==window){
      window.parent.postMessage({type:clear?'cr:workspace-clear-home':'cr:workspace-home'},location.protocol==='file:'?'*':location.origin);
      return;
    }
    if(clear){clearAll();try{sessionStorage.removeItem('cr_workspace_document_v1');}catch(_){}}
    location.href='index.html';
  }
  document.getElementById('btnReviewBack')?.addEventListener('click',()=>returnHome(false));
  document.getElementById('btnReviewClear')?.addEventListener('click',()=>returnHome(true));
  // 阅读工具栏统一承载返回编辑、原文导航和搜索。
  const btnEditBack = document.getElementById("btnEditBack");
  if (btnEditBack) btnEditBack.addEventListener("click", showEdit);
  document.getElementById('btnJumpReferences')?.addEventListener('click', () => {
    jumpToReferences().catch(error => showImportMsg('err', '跳转参考文献失败：' + (error?.message || error)));
  });
  const reviewToolbar = document.getElementById('reviewToolbar');
  const reviewToolbarStack = document.getElementById('reviewToolbarStack');
  function integrateSourceToolbar(toolbar){
    const host=document.getElementById('reviewSourceControls');
    if(!toolbar||!host)return;
    if(toolbar.classList.contains('pdf-source-toolbar')){
      // Reuse the viewer's actual controls so page, outline and zoom handlers stay intact.
      const zoom=document.createElement('details'),summary=document.createElement('summary'),panel=document.createElement('div');
      zoom.className='review-zoom';summary.title='缩放';panel.className='review-zoom-panel';
      summary.appendChild(toolbar.querySelector('[data-pdf-zoom]'));
      panel.append(toolbar.querySelector('[data-pdf-action="out"]'),toolbar.querySelector('[data-pdf-action="in"]'));
      zoom.append(summary,panel);toolbar.appendChild(zoom);
      const input=toolbar.querySelector('[data-pdf-page-input]');
      input.title='输入页码后按 Enter 跳转';
      // Compact labels retain the page field and total, without repeating 'Page … pages'.
      [...input.parentElement.childNodes].filter(node=>node.nodeType===3&&node.textContent.trim()&&node.textContent.trim()!=='/').forEach(node=>{
        const word=document.createElement('span');word.className='review-page-word';node.replaceWith(word);word.appendChild(node);
      });
      zoom.addEventListener('keydown',event=>{if(event.key==='Escape'&&zoom.open){event.preventDefault();zoom.open=false;summary.focus({preventScroll:true});}});
      document.addEventListener('pointerdown',event=>{if(!zoom.contains(event.target))zoom.open=false;});
    }
    toolbar.querySelectorAll('.pdf-outline>summary').forEach(summary=>{summary.title=summary.getAttribute('aria-label');});
    host.appendChild(toolbar);
  }
  function syncSourceToolbars(){
    const reading=!document.getElementById('docView').hidden;
    document.getElementById('reviewToolbar').dataset.sourceType=reading?currentSourceType:'';
    document.querySelectorAll('#reviewSourceControls>.pdf-source-toolbar,#reviewSourceControls>.docx-source-toolbar').forEach(toolbar=>{
      toolbar.hidden=!reading||!(toolbar.classList.contains('pdf-source-toolbar')?currentSourceType==='pdf'&&currentPdfBytes:currentSourceType==='word'&&currentDocxBytes);
      if(toolbar.hidden)toolbar.querySelectorAll('details[open]').forEach(details=>{details.open=false;});
    });
  }
  function updateReviewToolbarHeight(){
    const height = reviewToolbarStack.getBoundingClientRect().height;
    const pane = reviewToolbar.closest('.td-doc-pane');
    // The single reading bar now docks inside the document scroller.
    pane.style.setProperty('--review-toolbar-height', '0px');
    pane.style.setProperty('--pdf-toolbar-height', height + 'px');
  }
  updateReviewToolbarHeight();
  window.addEventListener('resize', updateReviewToolbarHeight);
  const reviewToolbarResizeObserver = new ResizeObserver(updateReviewToolbarHeight);
  reviewToolbarResizeObserver.observe(reviewToolbarStack);

  document.getElementById("btnImport").addEventListener("click", () => {
    document.getElementById("fileInput").click();
  });
  const importSelectedFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    document.documentElement.dataset.wordImportState = "running";
    document.documentElement.dataset.documentImportState = "running";
    try {
      if(file && (/\.pdf$/i.test(file.name || '') || file.type === 'application/pdf')) await importPdfFile(file);
      else await importWordFile(file);
    } finally {
      document.documentElement.dataset.wordImportState = "done";
      document.documentElement.dataset.documentImportState = "done";
      document.documentElement.dataset.wordImportMessage = document.getElementById("importMsg")?.textContent || "";
      document.documentElement.dataset.documentImportMessage = document.getElementById("importMsg")?.textContent || "";
      e.target.value = "";
    }
  };
  document.getElementById("fileInput").addEventListener("change", importSelectedFile);
  window.CitationFileDrop?.register(document.getElementById("fileInput"), importSelectedFile);

  document.getElementById("btnItalic").addEventListener("click", () => exec("italic"));
  document.getElementById("btnBold").addEventListener("click", () => exec("bold"));
  document.getElementById("btnUnderline").addEventListener("click", () => exec("underline"));
  document.getElementById("btnClearFormat").addEventListener("click", clearFormatting);
  document.getElementById("btnPastePlain").addEventListener("click", pastePlain);

  editor.addEventListener("keydown", (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if(!mod) return;
    const map = { i: "italic", b: "bold", u: "underline" };
    const cmd = map[e.key.toLowerCase()];
    if(cmd){ e.preventDefault(); exec(cmd); }
  });
  window.CitationRichText.bind(editor);

  // 点击文档中的高亮 → 已解决的绿色下划线重新显示批注；其余跳转对应批注
  document.getElementById("docView").addEventListener("click", (e) => {
    if(e.target.closest("[data-citation-group]"))return;
    const t = e.target.closest("[data-cmid]");
    if(!t) return;
    const cmid = t.dataset.cmid;
    if(isResolved(commentStatus(cmid))) revealFromGreen(cmid);
    else scrollToComment(cmid);
  });
  // 点击批注卡片 → 跳转文档高亮；点击「已解决 / 忽略」按钮执行对应操作
  document.getElementById("cmList").addEventListener("click", (e) => {
    const basisButton=e.target.closest('.cm-basis');
    if(basisButton){
      e.stopPropagation();
      if(reviewResultsState!=='current')return;
      const comment=renderedComments.find(c=>c.cmid===basisButton.dataset.cmid);
      if(comment?.basis)window.CitationDecisionBasis.open(comment.basis,{trigger:basisButton,locate:()=>scrollToHighlight(comment.cmid)});
      return;
    }
    const searchButton = e.target.closest('.cm-search-source');
    if(searchButton){
      e.stopPropagation();
      searchSourceFromComment(renderedComments.find(c => c.cmid === searchButton.closest('.cm-card').dataset.cmid));
      return;
    }
    const comparisonButton = e.target.closest('.citation-diff-jump');
    if(comparisonButton){
      e.stopPropagation();
      scrollToComparison(comparisonButton.closest('.cm-card').dataset.cmid, comparisonButton)
        .catch(error => showImportMsg('err', '跳转失败：' + (error?.message || error)));
      return;
    }
    const copyBtn = e.target.closest(".cm-copy");
    if(copyBtn){
      e.stopPropagation();
      const card = copyBtn.closest(".cm-card");
      const tag = card.querySelector(".cm-tag") ? card.querySelector(".cm-tag").textContent.trim() : '';
      const quote = card.querySelector(".cm-quote") ? card.querySelector(".cm-quote").textContent.trim() : '';
      const desc = card.querySelector(".cm-desc") ? card.querySelector(".cm-desc").textContent.trim() : '';
      const text = [tag, quote, desc].filter(Boolean).join('\n\n');
      const done = () => {
        const old = copyBtn.textContent;
        copyBtn.textContent = '✓';
        setTimeout(() => { copyBtn.textContent = old; }, 1200);
      };
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(done).catch(() => { fallbackCopy(text); done(); });
      } else { fallbackCopy(text); done(); }
      return;
    }
    const resolveBtn = e.target.closest(".cm-resolve");
    if(resolveBtn){
      e.stopPropagation();
      resolveToggle(resolveBtn.closest(".cm-card").dataset.cmid);
      return;
    }
    const ignoreCategoryBtn = e.target.closest(".cm-ignore-category");
    if(ignoreCategoryBtn){
      e.stopPropagation();
      ignoreCommentCategory(ignoreCategoryBtn.closest(".cm-card").dataset.cmid);
      return;
    }
    const ignoreBtn = e.target.closest(".cm-ignore");
    if(ignoreBtn){
      e.stopPropagation();
      ignoreComment(ignoreBtn.closest(".cm-card").dataset.cmid);
      return;
    }
    if(e.target.closest('.cm-more'))return;
    const t = e.target.closest(".cm-card");
    if(t) scrollToHighlight(t.dataset.cmid);
  });

  document.addEventListener('pointerdown',event=>{
    document.querySelectorAll('.cm-more[open]').forEach(menu=>{if(!menu.contains(event.target))menu.open=false;});
  });
  document.getElementById('cmList').addEventListener('keydown',event=>{
    const menu=event.target.closest('.cm-more[open]');
    if(event.key==='Escape'&&menu){event.preventDefault();event.stopPropagation();menu.open=false;menu.querySelector('summary').focus();}
  });

  function fallbackCopy(text){
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  // 审阅区滚动时更新底部状态栏的当前页码
  const _docScroll = document.querySelector('.td-doc-scroll');
  if(_docScroll) _docScroll.addEventListener('scroll', updatePageStatus, { passive: true });
  window.addEventListener('scroll', updatePageStatus, { passive: true });
  window.addEventListener('resize', updatePageStatus);
  [document.getElementById('txtBody'), editor].filter(Boolean).forEach(input => input.addEventListener('input', () => {
    if(currentSourceType !== 'word' || !currentDocxBytes) return;
    currentSourceType = 'paste';
    currentDocxBytes = null;
    currentDocxKey = null;
    lastBodyParagraphs = null;
    docxViewer?.clear();
  }));

  // 统一工作区入口：接收首页已解析的正文、富文本参考文献和原文件定位信息。
  function reviewSettingsChanged(){
    clearCommentUndo();setResultState('stale');
    citationReader?.clear();referenceBacklinks?.clear();window.CitationAnalysis?.cancel('review');window.CitationRuleRuntime?.cancel?.();
    checkSerial++;completedReview=null;lastReviewSnapshot=null;exportCheckSerial=-1;
    document.getElementById('btnExportIssues').disabled=true;
    analysisStatus('');
  }
  window.addEventListener('cr:review-change',reviewSettingsChanged);
  window.addEventListener('cr:rule-ready',reviewSettingsChanged);
  window.addEventListener('cr:review-session-change',event=>{if(event.detail.external&&reviewContext?.key===event.detail.key){commentState.clear();runCheck();}});
  ['txtBody', 'editor'].forEach(id => document.getElementById(id)?.addEventListener('input', () => { invalidateLocalDocument();analysisStatus('内容已修改，请重新检测以更新引用链接。');pdfViewer?.setCitationLinks([],null); }));
  ['txtBody','editor'].forEach(id=>document.getElementById(id)?.addEventListener('input',()=>{
    if(currentSourceType!=='pdf')return;
    currentSourceType='paste';currentPdfBytes=null;currentPdfLabels=null;
    lastBodySourceBlocks=[];lastReferenceSourceBlocks=[];lastBodyParagraphs=null;pdfViewer?.destroy();
  }));
  window.addEventListener('pagehide',()=>{importController?.abort();window.CitationAnalysis?.cancel('review');citationReader?.clear();pdfViewer?.destroy();});
  window.CitationReviewerPage = Object.freeze({
    getReviewKey:()=>reviewContext?.key,
    getReviewSnapshot:()=>lastReviewSnapshot,
    async whenReviewReady(){let pending;do{pending=latestReviewCheck;await pending;}while(pending!==latestReviewCheck);},
    run: runCheck,
    openCitation(cite,element){if(reviewResultsState==='current')citationReader?.open(cite.groupID,element,cite.memberIndex);},
    get resultsState(){return reviewResultsState;},
    async applyWorkspaceDocument(d){
      const previousSourceID=currentDocumentIdentity?.sourceID;
      invalidateLocalDocument();
      currentDocumentIdentity=d?.sourceID?{sourceID:d.sourceID,parserVersion:d.parserVersion}:null;
      resetSourceSearch();
      resetIgnoredCategories();
      d = d || {};
      d=window.CitationReviewSession?.applyPartition(d)||d;
      completedReview=d.completedReview||null;
      reviewSourceBody=d.bodyText||d.body||'';
      if(d.partitionFormat==='word')showReferenceRegionControl(d,d.fileName||'');
      if(d.sourceType === 'pdf'){
        if(!d.pdfBytes&&(!d.pdfDocumentRetained||d.sourceID&&d.sourceID!==previousSourceID)){currentPdfBytes=null;currentPdfLabels=null;pdfViewer?.destroy();}
        await applyPdfDocument({
          ...d,
          pdfDocumentRetained:!!(d.pdfDocumentRetained&&d.sourceID===previousSourceID&&pdfViewer?.hasDocument?.()),
          body:d.bodyText || '',
          references:d.referencesText || ''
        }, d.fileName || '', false).catch(error => showImportMsg('err', 'PDF 原文视图加载失败：' + (error?.message || error)));
        return;
      }
      currentSourceType = d.sourceType || 'paste';
      if(currentSourceType === 'word' && d.docxBytes) loadDocxSource(d.docxBytes, d.docxToken || d.docxBytes);
      else if(currentSourceType !== 'word'){
        currentDocxBytes = null;
        currentDocxKey = null;
        docxViewer?.clear();
      }
      currentPdfBytes = null;
      currentPdfLabels = null;
      lastBodySourceBlocks = [];
      lastReferenceSourceBlocks = [];
      if(pdfViewer) pdfViewer.destroy();
      const body = document.getElementById('txtBody');
      if(body) body.value = d.bodyText || '';
      lastBodyParagraphs = Array.isArray(d.bodyBlocks)
        ? d.bodyBlocks.filter(x => x && x.text).map(x => ({ ...x, page:Number(x.page)||null }))
        : null;
      const blocks = Array.isArray(d.referenceBlocks) ? d.referenceBlocks : [];
      if(currentSourceType === 'word')lastReferenceSourceBlocks=blocks;
      if(blocks.length){
        editor.innerHTML = sanitizeEditorHtml(blocks.map(x => `<div${Number(x.page)>0?` data-page="${Number(x.page)}"`:''}>${x.html || escapeHtml(x.text || '')}</div>`).join(''));
        Array.from(editor.children).forEach((line,index) => { const page=Number(blocks[index]?.page); if(page>0)line.dataset.page=String(page);if(currentSourceType==='word')line.dataset.wordReferenceIndex=String(index); });
      }else if(d.referencesHtml){
        editor.innerHTML = sanitizeEditorHtml(d.referencesHtml);
      }else{
        setEditorFromText(d.referencesText || '');
      }
      updateFileNameBadge(d.fileName || '');
      window.CitationReviewActions?.reset();
    }
  });

  // 初始：进入编辑视图
  showEdit();
  document.documentElement.dataset.citationReviewerReady = "true";
