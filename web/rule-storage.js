/* Persistent rule profiles: browser storage on Web, constrained IPC on Desktop. */
(function (global) {
  'use strict';
  const contract = global.CitationRuleProfile;
  const KEY = 'cr_rule_profiles_v1';
  const fallback = () => ({ activeID: 'apa7', profiles: [contract.clone(contract.builtIn)] });
  function read() {
    let saved;
    try { saved = JSON.parse(global.localStorage.getItem(KEY) || '{}'); } catch (_) { return fallback(); }
    const bundle = fallback(), ids = new Set(['apa7']);
    for (const profile of Array.isArray(saved?.profiles) ? saved.profiles : []) {
      if (!contract.validate(profile).ok || ids.has(profile.id.toLowerCase())) continue;
      ids.add(profile.id.toLowerCase()); bundle.profiles.push(profile);
    }
    if (bundle.profiles.some(p => p.id === saved?.activeID)) bundle.activeID = saved.activeID;
    return bundle;
  }
  function publish(bundle) { global.dispatchEvent(new CustomEvent('cr:rule-bundle', { detail: bundle })); return bundle; }
  function write(bundle) {
    // Persist before publishing so a failed write never activates an unsaved profile.
    global.localStorage.setItem(KEY, JSON.stringify(bundle));
    return publish(bundle);
  }
  const desktop = global.CitationDesktop;
  async function getBundle() { return desktop ? desktop.getRuntimeBundle() : read(); }
  async function setActive(id) {
    if (desktop) { if (!await desktop.setActiveProfile(id)) throw new Error('切换规则失败。'); return; }
    const bundle = read();
    if (!bundle.profiles.some(p => p.id === id)) throw new Error('规则不存在。');
    bundle.activeID = id; write(bundle);
  }
  async function importProfile(profile) {
    const checked = contract.validate(profile);
    if (!checked.ok) throw new Error(checked.errors.join(' '));
    if (desktop) {
      const result = await desktop.importRuleProfile(profile);
      if (!result.ok) throw new Error(result.message || '导入规则失败。');
      return result;
    }
    const bundle = read();
    const conflict = bundle.profiles.find(p => p.id.toLowerCase() === profile.id.toLowerCase());
    if (conflict && conflict.id !== profile.id) throw new Error('规则 ID 与已有规则仅大小写不同，请使用不同 ID。');
    bundle.profiles = bundle.profiles.filter(p => p.id !== profile.id).concat(contract.clone(profile));
    bundle.activeID = profile.id; write(bundle);
    return { ok: true, id: profile.id, name: profile.name };
  }
  async function remove(id) {
    if (id.toLowerCase() === 'apa7') throw new Error('内置 APA 7 不能删除。');
    if (desktop) {
      const result = await desktop.deleteRuleProfile(id);
      if (!result.ok) throw new Error(result.message || '删除规则失败。');
      return;
    }
    const bundle = read();
    if (!bundle.profiles.some(p => p.id === id)) throw new Error('规则不存在。');
    bundle.profiles = bundle.profiles.filter(p => p.id !== id);
    if (bundle.activeID === id) bundle.activeID = 'apa7';
    write(bundle);
  }
  function download(name, content, type = 'application/json') {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a'); link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function exportProfile(id) {
    if (desktop) return desktop.exportRuleProfile(id);
    const profile = (await getBundle()).profiles.find(p => p.id === id);
    if (!profile || id === 'apa7') throw new Error('请选择自定义规则导出。');
    download(id + '.json', JSON.stringify(profile, null, 2) + '\n');
    return { ok: true, downloadStarted: true };
  }
  global.addEventListener('storage', e => { if (!desktop && (e.key === KEY || e.key === null)) publish(read()); });
  global.CitationRuleStorage = Object.freeze({ getBundle, setActive, importProfile, remove, exportProfile, download });
})(window);
