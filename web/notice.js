(function () {
  'use strict';
  const timers = new WeakMap(), exits = new WeakMap();
  const visible = new Set();
  const origin = () => location.protocol === 'file:' ? '*' : location.origin;
  function workspaceParent() {
    try { return window.parent !== window && window.parent.document.getElementById('workspaceFrame')?.contentWindow === window; }
    catch (_) { return false; }
  }
  function prepare(el) {
    el.classList.add('cr-notice');
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
    if (el.parentNode !== document.body) document.body.appendChild(el);
  }
  function position(el) {
    let bottom = 0;
    document.querySelectorAll('.cr-topbar, .workspace-subnav, .tool-subnav, .subnav, .cr-file-safety').forEach(bar => {
      if (!bar.getClientRects().length) return;
      const rect = bar.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) bottom = Math.max(bottom, rect.bottom);
    });
    el.style.top = Math.max(12, Math.min(bottom + 12, window.innerHeight - el.offsetHeight - 12)) + 'px';
  }
  function cancel(el) {
    clearTimeout(timers.get(el));
    clearTimeout(exits.get(el));
    timers.delete(el);
    exits.delete(el);
  }
  function hide(el) {
    if (!el) return;
    cancel(el);
    if (workspaceParent()) {
      el.hidden = true;
      window.parent.postMessage({ type: 'cr:notice', text: '' }, origin());
      return;
    }
    el.dataset.open = 'false';
    if (el.hidden) return;
    // Keep the node mounted for its exit; a newer message can reverse the fade.
    exits.set(el, setTimeout(() => { el.hidden = true; visible.delete(el); exits.delete(el); }, 200));
  }
  function show(el, text, options = {}) {
    if (!el) return;
    if (!text) { hide(el); return; }
    cancel(el);
    prepare(el);
    el.textContent = text || '';
    const kind = options.kind === 'err' ? 'err' : options.kind === 'warn' ? 'warn' : 'ok';
    const duration = Number.isFinite(options.duration) ? Math.max(0, options.duration) : kind === 'ok' ? 5000 : 10000;
    el.dataset.kind = kind;
    if (workspaceParent()) {
      el.hidden = true;
      window.parent.postMessage({ type: 'cr:notice', text: el.textContent, kind, duration }, origin());
      return;
    }
    const entering = el.hidden;
    if (entering) el.dataset.open = 'false';
    el.hidden = false;
    visible.add(el);
    position(el);
    if (entering) void el.offsetWidth; // Establish the opacity baseline before revealing.
    el.dataset.open = 'true';
    if (duration) timers.set(el, setTimeout(() => hide(el), duration));
  }
  let pending = false;
  function reposition() {
    if (pending || !visible.size) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; visible.forEach(position); });
  }
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', reposition, { passive: true });
  window.addEventListener('cr:file-safety-change', reposition);
  window.addEventListener('message', e => {
    const frame = document.getElementById('workspaceFrame');
    if (!frame || e.source !== frame.contentWindow || (location.protocol !== 'file:' && e.origin !== location.origin) || e.data?.type !== 'cr:notice') return;
    if (typeof e.data.text === 'string') show(document.getElementById('workspaceMessage'), e.data.text, { kind: e.data.kind, duration: e.data.duration });
  });
  window.CitationNotice = Object.freeze({ show, hide });
})();
