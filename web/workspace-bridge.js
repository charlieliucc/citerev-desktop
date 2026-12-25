(function () {
  'use strict';
  const targetOrigin = () => location.protocol === 'file:' ? '*' : location.origin;
  const acceptsOrigin = e => location.protocol === 'file:' ? true : e.origin === location.origin;
  if (window.parent !== window) document.documentElement.dataset.workspaceEmbedded = 'true';
  let applying = false;
  let lastAutoRunKey = '', lastAppliedRevision,appliedSourceID=null;
  const request = new URLSearchParams(location.search).get('workspaceRequest');
  const activity = (phase, detail, error) => {
    if (window.parent !== window) window.parent.postMessage({ type: 'cr:workspace-activity', request, phase, detail, error }, targetOrigin());
  };
  const checkState=state=>{
    if(window.parent!==window)window.parent.postMessage({type:'cr:workspace-check-state',request,state},targetOrigin());
  };
  const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function refsHtml(d) {
    if (d.referencesHtml) return d.referencesHtml;
    const blocks = d.referenceBlocks && d.referenceBlocks.length ? d.referenceBlocks.map(b => b.html || esc(b.text)) : String(d.referencesText || '').split(/\n\s*\n|\n/).filter(Boolean).map(esc);
    return blocks.map(html => '<div>' + html + '</div>').join('');
  }
  async function apply(d) {
    if (d.workspaceRevision !== undefined && d.workspaceRevision === lastAppliedRevision) return;
    lastAppliedRevision = d.workspaceRevision;
    appliedSourceID=d.sourceID||null;
    applying = true;
    activity('working', '正在准备原文和参考文献…');
    await nextPaint();
    try {
      if (window.CitationReviewerPage?.applyWorkspaceDocument) await window.CitationReviewerPage.applyWorkspaceDocument(d);
      if (window.CitationReportPage?.applyWorkspaceDocument) await window.CitationReportPage.applyWorkspaceDocument(d);
      if (window.CitationDistributionPage?.applyWorkspaceDocument) await window.CitationDistributionPage.applyWorkspaceDocument(d);
      const body = document.getElementById('txtBody');
      const editor = document.getElementById('editor');
      const report = document.getElementById('documentInput');
      const refs = document.getElementById('refs');
      const distribution = document.getElementById('docInput');
      // Apply home choices before any explicitly requested network check can run.
      if(d.featureOptions){
        const sensitivity=document.getElementById('sensitivity'),verification=document.getElementById('includeVerification');
        if(sensitivity&&['medium','high'].includes(d.featureOptions.sensitivity)&&sensitivity.value!==d.featureOptions.sensitivity){sensitivity.value=d.featureOptions.sensitivity;sensitivity.dispatchEvent(new Event('change',{bubbles:true}));}
        if(verification&&typeof d.featureOptions.includeVerification==='boolean'&&verification.checked!==d.featureOptions.includeVerification){verification.checked=d.featureOptions.includeVerification;verification.dispatchEvent(new Event('change',{bubbles:true}));}
      }
      if (body && !window.CitationReviewerPage) { body.value = d.bodyText || ''; body.dispatchEvent(new Event('input', { bubbles: true })); }
      if (editor && !window.CitationReviewerPage) { editor.innerHTML = window.CitationRichText ? window.CitationRichText.sanitize(refsHtml(d)) : esc(d.referencesText || ''); editor.dispatchEvent(new Event('input', { bubbles: true })); }
      if (report && !window.CitationReportPage) { report.value = d.fullText || [d.bodyText, d.referencesText].filter(Boolean).join('\n\nReferences\n'); report.dispatchEvent(new Event('input', { bubbles: true })); }
      if (refs) {
        if (refs.isContentEditable && window.CitationVerifierEditor) window.CitationVerifierEditor.setHtml(refsHtml(d));
        else if (refs.isContentEditable) refs.textContent = d.referencesText || d.fullText || '';
        else refs.value = d.referencesText || d.fullText || '';
        refs.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (distribution && !window.CitationDistributionPage) { distribution.value = d.fullText || [d.bodyText, d.referencesText].filter(Boolean).join('\n\nReferences\n'); distribution.dispatchEvent(new Event('input', { bubbles: true })); }
      applying = false;
      await autoRun(d);
      activity('ready');
    } catch (error) {
      activity('ready', '', '页面准备失败：' + (error.message || error));
    } finally { applying = false; }
  }
  async function autoRun(d) {
    const content = String(d.fullText || d.referencesText || '').trim();
    if (!content) return;
    const key = location.pathname + '|' + (d.workspaceRevision ?? '') + '|' + content;
    if (key === lastAutoRunKey) return;
    lastAutoRunKey = key;
    // The workspace Start button supplies this intent for this page load only.
    // Opening a tab or restoring a document never starts network verification.
    const requestedPage=d.runVerification?window.CitationVerifierPage:d.runReport?window.CitationReportPage:null;
    if (requestedPage?.run) {
      activity('ready');
      checkState('working');
      // The preparation phase releases the page immediately; progress lives in the feature.
      Promise.resolve().then(()=>requestedPage.run()).then(()=>checkState(d.runReport&&!requestedPage.getReportSnapshot?.()?'ready':'complete'),()=>checkState('ready'));
      return;
    }
    // Other network actions still require their own explicit click.
    const page = window.CitationReviewerPage || window.CitationDistributionPage;
    if (!page?.run) return;
    activity('working', d.completedReview?'正在打开已完成的审查结果…':'正在本地分析文档，页数较多时需要更长时间，请稍候…');
    await nextPaint();
    await page.run(d.completedReview);
  }
  function notify() {
    if (applying) return;
    const body = document.getElementById('txtBody'), editor = document.getElementById('editor'), report = document.getElementById('documentInput'), refs = document.getElementById('refs'), distribution = document.getElementById('docInput');
    const refsText = editor?.textContent || (refs?.isContentEditable ? refs.textContent : refs?.value) || '';
    const refsRichHtml = editor?.innerHTML || (refs?.isContentEditable ? refs.innerHTML : '') || '';
    const fullText = report?.value || distribution?.value || [body?.value || '', refsText].filter(Boolean).join('\n\nReferences\n');
    window.parent !== window && window.parent.postMessage({ type: 'cr:document-update', document: body && editor ? { fullText, bodyText: body.value, referencesText: refsText, referencesHtml: refsRichHtml } : report || distribution ? { fullText } : { referencesText: refsText, referencesHtml: refsRichHtml } }, targetOrigin());
  }
  window.addEventListener('message', e => { if (e.source !== window.parent || !acceptsOrigin(e) || e.data?.type !== 'cr:document') return; apply(e.data.document || {}); });
  window.addEventListener('cr:partition-change',event=>{if(window.parent===window)return;const {pdfBytes,docxBytes,...partition}=event.detail||{};window.parent.postMessage({type:'cr:document-partition',document:partition},targetOrigin());});
  window.CitationWorkspaceBridge = Object.freeze({ apply,get sourceID(){return appliedSourceID;} });
  ['txtBody', 'editor', 'documentInput', 'refs', 'docInput'].forEach(id => document.getElementById(id)?.addEventListener('input', notify));
  ['sensitivity','includeVerification'].forEach(id=>document.getElementById(id)?.addEventListener('change',event=>{
    if(applying||window.parent===window)return;
    const options=id==='sensitivity'?{sensitivity:event.target.value}:{includeVerification:event.target.checked};
    window.parent.postMessage({type:'cr:feature-options',options},targetOrigin());
  }));
  window.parent !== window && window.parent.postMessage({ type: 'cr:request-document' }, targetOrigin());
})();
