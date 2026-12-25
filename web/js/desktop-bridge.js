/* Desktop capability bridge. Child pages never enable Node integration. */
(function (global) {
  'use strict';
  if (global.self !== global.top) document.documentElement.classList.add('in-iframe');
  if (location.protocol !== 'citerev:' || new URLSearchParams(location.search).has('print')) return;
  document.documentElement.dataset.platform = 'electron';
  const origin = location.origin;
  const api = global.electronAPI;
  const pending = new Map();
  let serial = 0, bundlePromise, projectProfile=null;
  const frames = () => [...document.querySelectorAll('#workspaceFrame, #settingsFrame')];
  const methods = ['getRuleRuntimeBundle', 'exportReportPdf', 'exportReportWord', 'setActiveProfile', 'importRuleProfile', 'deleteRuleProfile', 'exportRuleProfile'];
  async function runtimeBundle(){const bundle=await api.getRuleRuntimeBundle();return projectProfile?{activeID:projectProfile.id,profiles:[...bundle.profiles.filter(item=>item.id!==projectProfile.id),projectProfile]}:bundle;}
  function request(method, payload) {
    if(method==='getRuleRuntimeBundle'&&api)return runtimeBundle();
    if(method==='setActiveProfile')projectProfile=null;
    if (api) return api[method](payload);
    const id = ++serial;
    return new Promise((resolve, reject) => {
      const timeout = method === 'getRuleRuntimeBundle' ? setTimeout(() => { pending.delete(id); reject(new Error('桌面功能连接超时。')); }, 10000) : null;
      pending.set(id, { resolve, reject, timeout });
      global.parent.postMessage({ type: 'cr:desktop-request', id, method, payload }, origin);
    });
  }
  global.addEventListener('message', async event => {
    if (event.origin !== origin) return;
    const data = event.data;
    if (!api && event.source === global.parent) {
      if (data?.type === 'cr:desktop-response' && pending.has(data.id)) {
        const item = pending.get(data.id); pending.delete(data.id); clearTimeout(item.timeout);
        data.error ? item.reject(new Error(data.error)) : item.resolve(data.result);
      }
      if (data?.type === 'cr:desktop-bundle') { bundlePromise = Promise.resolve(data.bundle); global.dispatchEvent(new CustomEvent('cr:rule-bundle', { detail: data.bundle })); }
      return;
    }
    if (!api || !frames().some(frame => event.source === frame.contentWindow) || data?.type !== 'cr:desktop-request' || !methods.includes(data.method)) return;
    try {
      if(data.method==='setActiveProfile')projectProfile=null;
      const result = data.method==='getRuleRuntimeBundle'?await runtimeBundle():await api[data.method](data.payload);
      event.source.postMessage({ type: 'cr:desktop-response', id: data.id, result }, origin);
    } catch (error) { event.source.postMessage({ type: 'cr:desktop-response', id: data.id, error: error.message }, origin); }
  });
  global.CitationDesktop = Object.freeze({
    getRuntimeBundle: () => request('getRuleRuntimeBundle'),
    exportReportPdf: payload => request('exportReportPdf', payload),
    exportReportWord: payload => request('exportReportWord', payload),
    setActiveProfile: id => request('setActiveProfile', id),
    importRuleProfile: profile => request('importRuleProfile', profile),
    deleteRuleProfile: id => request('deleteRuleProfile', id),
    exportRuleProfile: id => request('exportRuleProfile', id),
    setReviewRule(profile){projectProfile=profile?structuredClone(profile):null;return refresh();}
  });
  // The shared language layer localizes during parsing, so render the desktop suffix from the version
  // number itself and keep the node owned by this bridge instead of patching the localized string.
  function renderVersionLabels() {
    const catalog = global.CitationI18n, version = node => /(\d+(?:\.\d+)*\s*\(\s*\d+\s*\))/.exec(node.textContent)?.[1];
    const render = (node, template) => {
      const value = version(node);
      if (!value) return;
      node.dataset.i18nSkip = '';
      node.textContent = catalog ? catalog.format(template, { 1: value }) : template.replace('{1}', value);
    };
    document.querySelectorAll('.cr-version, .sf-ver').forEach(node => render(node, '版本 {1} · 桌面版'));
    document.querySelectorAll('.about-brand small, .about-brand .ver').forEach(node => render(node, '{1} · 桌面版'));
    document.querySelectorAll('.cr-brand small').forEach(node => { node.textContent = 'Desktop'; });
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.cr-desktop').forEach(node => node.remove());
    renderVersionLabels();
    document.querySelectorAll('.about-brand span').forEach(node => { if (/^(?:CiteRev Web|引用审查 CiteRev Web)$/.test(node.textContent.trim())) node.textContent = 'CiteRev Desktop'; });
    document.querySelectorAll('.cr-brand').forEach(node => node.setAttribute('aria-label', '引用审查桌面版首页'));
    document.title = document.title.replace(/网页版/g, '桌面版').replace(/CiteRev Web/g, 'CiteRev Desktop');
  });
  global.addEventListener('cr:locale-change', () => renderVersionLabels());
  if (!api) return;
  async function refresh() {
    const bundle = await runtimeBundle();
    bundlePromise = Promise.resolve(bundle);
    global.dispatchEvent(new CustomEvent('cr:rule-bundle', { detail: bundle }));
    frames().forEach(frame => frame.contentWindow?.postMessage({ type: 'cr:desktop-bundle', bundle }, origin));
  }
  api.onProfilesUpdated(() => {projectProfile=null;refresh().catch(showError);});
  function showError(error) { const message = document.getElementById('workspaceMessage'); if (message) { message.hidden=false; message.textContent = error.message || String(error); } }
  global.addEventListener('DOMContentLoaded', async () => {
    const button = document.getElementById('workspaceImport');
    if (button) api.onMenuImportWord(() => button.click());
  });
})(window);
