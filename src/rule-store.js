'use strict';
const fs = require('node:fs');
const path = require('node:path');
const contract = require('../web/js/rule-profile.js');
class RuleStore {
  constructor(userData) { this.directory = path.join(userData, 'Rules'); this.activeFile = path.join(userData, 'activeCitationRuleProfile'); fs.mkdirSync(this.directory, { recursive: true }); }
  profiles() {
    const result = [contract.clone(contract.builtIn)];
    for (const file of fs.readdirSync(this.directory)) {
      if (!file.endsWith('.json')) continue;
      try {
        const fullPath = path.join(this.directory, file);
        if (!fs.statSync(fullPath).isFile() || fs.statSync(fullPath).size > 262144) continue;
        const profile = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        if (contract.validate(profile).ok && file === profile.id + '.json') result.push(profile);
      } catch (_) { /* Invalid or damaged profiles cannot become active. */ }
    }
    return result.sort((a, b) => a.id === 'apa7' ? -1 : b.id === 'apa7' ? 1 : a.name.localeCompare(b.name));
  }
  bundle() {
    const profiles = this.profiles(); let saved;
    try { saved = fs.readFileSync(this.activeFile, 'utf8').trim(); } catch (_) { /* First launch. */ }
    return { activeID: profiles.some(profile => profile.id === saved) ? saved : 'apa7', profiles };
  }
  setActive(id) {
    if (typeof id !== 'string' || !this.profiles().some(profile => profile.id === id)) return false;
    this.atomicWrite(this.activeFile, id); return true;
  }
  atomicWrite(file, content) {
    const temp = file + '.tmp';
    try { fs.writeFileSync(temp, content, { mode: 0o600 }); fs.renameSync(temp, file); }
    finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
  }
  importFile(file) {
    if (fs.statSync(file).size > 262144) throw new Error('规则大小不得超过 256 KB。');
    const profile = JSON.parse(fs.readFileSync(file, 'utf8'));
    return this.importProfile(profile);
  }
  importProfile(profile) {
    if (Buffer.byteLength(JSON.stringify(profile), 'utf8') > 262144) throw new Error('规则大小不得超过 256 KB。');
    const checked = contract.validate(profile);
    if (!checked.ok) throw new Error(checked.errors.join(' '));
    if (this.profiles().some(item => item.id.toLowerCase() === profile.id.toLowerCase() && item.id !== profile.id)) throw new Error('规则 ID 与已安装规则仅大小写不同，请使用不同 ID。');
    this.atomicWrite(path.join(this.directory, profile.id + '.json'), JSON.stringify(profile, null, 2));
    this.setActive(profile.id);
    return { ok: true, id: profile.id, name: profile.name };
  }
  remove(id) {
    const profile = this.profiles().find(item => item.id === id);
    if (!profile || profile.id === 'apa7') throw new Error('内置规则不能删除，或规则不存在。');
    const wasActive = this.bundle().activeID === id;
    if (wasActive) this.setActive('apa7');
    fs.unlinkSync(path.join(this.directory, profile.id + '.json'));
    return { ok: true };
  }
}
module.exports = { RuleStore };
