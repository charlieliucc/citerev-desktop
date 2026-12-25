/* File drops use the same local import handlers as the file picker. */
(function () {
  'use strict';
  const handlers = new WeakMap();
  const pendingKey = 'cr_pending_file_drop_v1';
  let overlay, message, depth = 0, importing = false;
  let batchHandler=null,batchActive=()=>false;
  function workspaceParent() {
    try {
      return window.parent !== window && ['workspaceFrame','settingsFrame'].some(id=>window.parent.document.getElementById(id)?.contentWindow===window) ? window.parent : null;
    } catch (_) { return null; }
  }
  const input = () => document.querySelector('#workspaceFile, #fileInput, #wordFile');
  const hasFiles = transfer => !!transfer && (Array.from(transfer.types || []).includes('Files') || Array.from(transfer.items || []).some(item => item.kind === 'file'));
  const supported = file => /\.(?:docx|pdf)$/i.test(file.name || '') || /^(?:application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/.test(file.type || '');
  function notify(text, kind = 'warn') {
    const parent = workspaceParent();
    if (parent?.CitationFileDrop) return parent.CitationFileDrop.notify(text, kind);
    if (!message) { message = document.createElement('div'); message.hidden = true; document.body.appendChild(message); }
    window.CitationNotice.show(message, text, { kind });
  }
  function highlight(visible) {
    const parent = workspaceParent();
    if (parent?.CitationFileDrop) return parent.CitationFileDrop.highlight(visible);
    if (overlay) overlay.hidden = !visible;
  }
  function reset() { depth = 0; highlight(false); }
  async function handoff(file) {
    const store = window.CitationWorkspaceSourceStore;
    let id;
    try {
      const previous = sessionStorage.getItem(pendingKey);
      if (previous) { sessionStorage.removeItem(pendingKey); await store.forget(previous); }
      id = await store.retain({ file, fileName: file.name, droppedAt: Date.now() });
      sessionStorage.setItem(pendingKey, id);
      location.assign(new URL('index.html', location.href).href);
    } catch (error) {
      if (id) { await store.forget(id); sessionStorage.removeItem(pendingKey); }
      throw error;
    }
  }
  async function receive(files) {
    const parent = workspaceParent();
    if (parent?.CitationFileDrop) return parent.CitationFileDrop.receive(files);
    reset();
    if(batchHandler&&(files.length>1||batchActive())){
      if(importing)return notify('正在导入文件，请等待完成后再拖入。');
      importing=true;try{await batchHandler(files);}catch(error){notify('导入失败：'+(error.message||error),'err');}finally{importing=false;}return;
    }
    if (files.length !== 1) return notify('请一次拖入一个 Word（.docx）或 PDF 文件。');
    const file = files[0];
    if (!supported(file)) return notify('支持导入 Word（.docx）和 PDF 文件，请检查文件格式。');
    if (importing) return notify('正在导入文件，请等待完成后再拖入。');
    importing = true;
    try {
      const target = input();
      if (!target) return await handoff(file);
      const handler = handlers.get(target);
      if (!handler) throw new Error('导入功能尚未准备好，请稍后重试');
      const transfer = new DataTransfer();
      transfer.items.add(file);
      target.files = transfer.files;
      await handler.call(target, { target });
    } catch (error) {
      notify('导入失败：' + (error.message || error), 'err');
    } finally { importing = false; }
  }
  async function resume() {
    if (!document.getElementById('workspaceFile')) return;
    let id;
    try {
      id = sessionStorage.getItem(pendingKey);
      if (!id) return;
      sessionStorage.removeItem(pendingKey);
      const store = window.CitationWorkspaceSourceStore;
      const source = await store.restore(id);
      await store.forget(id);
      if (!source?.file || Date.now() - source.droppedAt > 5 * 60 * 1000) return notify('拖入的文件未能恢复，请重新拖入。');
      await receive([new File([source.file], source.fileName, { type: source.file.type })]);
    } catch (error) { notify('导入失败：' + (error.message || error), 'err'); }
  }
  function start() {
    overlay = document.createElement('div');
    overlay.className = 'cr-file-drop';
    overlay.hidden = true;
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    overlay.innerHTML = '<div class="cr-file-drop-card"><strong>松开即可导入文件</strong><span>支持 Word（.docx）和 PDF · 一次一个文件</span><small>文件将在本地读取</small></div>';
    document.body.appendChild(overlay);
    document.addEventListener('dragenter', event => {
      if (!hasFiles(event.dataTransfer)) return;
      event.preventDefault(); depth++; highlight(true);
    }, true);
    document.addEventListener('dragover', event => {
      if (!hasFiles(event.dataTransfer)) return;
      event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; highlight(true);
    }, true);
    document.addEventListener('dragleave', event => {
      if (!hasFiles(event.dataTransfer)) return;
      if (!event.relatedTarget || --depth <= 0) reset();
    }, true);
    document.addEventListener('drop', event => {
      if (!hasFiles(event.dataTransfer)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      reset(); receive(Array.from(event.dataTransfer.files || []));
    }, true);
    document.addEventListener('dragend', reset, true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') reset(); });
    window.addEventListener('blur', reset);
    window.addEventListener('pagehide', reset);
    resume();
  }
  window.CitationFileDrop = Object.freeze({ register: (target, handler) => handlers.set(target, handler),registerBatch(handler,active=()=>false){batchHandler=handler;batchActive=active;const label=overlay?.querySelector?.('span');if(label)label.textContent='支持 Word（.docx）和 PDF · 可一次拖入多个文件';}, receive, highlight, notify });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
