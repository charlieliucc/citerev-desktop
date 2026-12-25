(function () {
  'use strict';
  const offline = '文件仅在本地处理，不会保存至服务器。';
  const online = '点击开始会向第三方服务器发送参考文献列表信息，以检验真伪。';
  const feature = path => /(?:^|\/)verify\.html$/.test(path) ? 'verify' : /(?:^|\/)report\.html$/.test(path) ? 'report' : 'local';
  const targetOrigin = () => location.protocol === 'file:' ? '*' : location.origin;
  function embedded() {
    if (window.parent === window) return false;
    // Local-file frames may have opaque origins, so parent.document is not reliable.
    if (document.documentElement.dataset.workspaceEmbedded === 'true' || new URLSearchParams(location.search).get('embed') === '1') return true;
    try { return window.parent !== window && window.parent.document.getElementById('workspaceFrame')?.contentWindow === window; }
    catch (_) { return false; }
  }
  function start() {
    const frame = document.getElementById('workspaceFrame');
    const bar = document.createElement('div');
    bar.id = 'crFileSafety';
    bar.className = 'cr-file-safety';
    bar.setAttribute('role', 'note');
    bar.innerHTML = '<div class="cr-file-safety-content"><svg class="cr-file-safety-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6Z"/><path d="m8 12 3 3 5-6"/></svg><strong>文件安全</strong><span class="cr-file-safety-copy" aria-live="polite" aria-atomic="true"></span></div>';
    const toolbar = [...document.querySelectorAll('.workspace-subnav, .tool-subnav, .subnav')].pop() || document.querySelector('.cr-topbar');
    const documentToolbar = document.querySelector('.workspace-subnav');
    const safetyHost=document.getElementById('workspaceMenuSafety');
    const networkNotice=document.getElementById('workspaceNetworkNotice');
    const previous = document.querySelector('.net-warn');
    if (safetyHost) safetyHost.append(bar);
    else if (documentToolbar) documentToolbar.after(bar);
    else if (previous) previous.replaceWith(bar);
    else if (toolbar) toolbar.after(bar);
    else document.body.prepend(bar);
    const copy = bar.querySelector('.cr-file-safety-copy');
    const title = bar.querySelector('strong');
    function networkMode() {
      if (!frame) return feature(location.pathname) === 'verify' || (feature(location.pathname) === 'report' && !!document.getElementById('includeVerification')?.checked);
      if (!document.body.classList.contains('workspace-active')) {
        const selected = document.getElementById('workspaceFeatureSelect')?.value||document.querySelector('[data-start-feature][aria-pressed="true"]')?.dataset.startFeature;
        return selected === 'verify' || selected === 'report' && (document.getElementById('workspaceIncludeVerification')?.checked??true);
      }
      const mode = feature(new URL(frame.getAttribute('src') || 'about:blank', location.href).pathname);
      if (mode === 'verify') return true;
      if (mode !== 'report') return false;
      try { return frame.contentDocument?.getElementById('includeVerification')?.checked ?? true; }
      catch (_) { return true; }
    }
    function refresh() {
      bar.hidden = embedded();
      const network = networkMode();
      bar.dataset.network = String(network);
      title.textContent = safetyHost ? '文件安全' : network ? '风险提醒' : '文件安全';
      const text = safetyHost ? network ? '核验时联网' : '仅本机处理' : network ? online : offline;
      if (copy.textContent !== text) copy.textContent = text;
      if(networkNotice){
        networkNotice.hidden=!network||document.body.classList.contains('settings-active');
        const note=networkNotice.querySelector('.workspace-network-copy');
        if(note.textContent!==online)note.textContent=online;
      }
      window.dispatchEvent(new Event('cr:file-safety-change'));
      if (embedded()) window.parent.postMessage({ type: 'cr:file-safety' }, targetOrigin());
    }
    const nav = document.querySelector('.cr-topbar');
    const measureNav = () => document.documentElement.style.setProperty('--cr-navigation-height', (nav?.getBoundingClientRect().height || 0) + 'px');
    measureNav();
    if (nav && window.ResizeObserver) new ResizeObserver(measureNav).observe(nav);
    document.addEventListener('change', e => { if (['includeVerification','workspaceFeatureSelect','workspaceIncludeVerification'].includes(e.target.id)) refresh(); });
    window.addEventListener('message', e => {
      if (!frame || e.source !== frame.contentWindow || (location.protocol !== 'file:' && e.origin !== location.origin) || e.data?.type !== 'cr:file-safety') return;
      refresh();
    });
    if (frame) {
      frame.addEventListener('load', refresh);
      const observer = new MutationObserver(refresh);
      observer.observe(frame, { attributes: true, attributeFilter: ['src'] });
      observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      const picker = document.querySelector('.workspace-feature-picker');
      if (picker) observer.observe(picker, { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
    }
    // Allow the reference review area to fit below the permanent reminder.
    function measureBar() { const visible=safetyHost?networkNotice:bar;document.documentElement.style.setProperty('--cr-file-safety-height', (!visible||visible.hidden ? 0 : visible.getBoundingClientRect().height) + 'px'); }
    if (window.ResizeObserver) new ResizeObserver(measureBar).observe(safetyHost?networkNotice:bar);
    window.CitationFileSafety = Object.freeze({ refresh });
    refresh(); measureBar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
