'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { validate: validateProfile } = require('../web/js/rule-profile');
const MAX_FILE = 64 * 1024 * 1024, MAX_RECORD = 32 * 1024 * 1024;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const validSource = value => typeof value === 'string' && /^sha256:[a-f0-9]{64}$/.test(value);
function dataOnly(value) {
  const text = JSON.stringify(value);
  if (!text || Buffer.byteLength(text) > MAX_RECORD) throw new Error('审查记录超过 32 MB。');
  return JSON.parse(text, (key, item) => {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('审查记录含无效字段。');
    if (/html$/i.test(key) || ['pdfBytes', 'docxBytes', 'base64', 'fullText', 'bodyText', 'referencesText'].includes(key)) return undefined;
    return item;
  });
}
function validate(input) {
  const value = dataOnly(input);
  if (value.schemaVersion !== 1 || !validSource(value.sourceID) || !Number.isSafeInteger(value.revision) || value.revision < 0 || typeof value.fileName !== 'string' || value.fileName.length > 1000) throw new Error('审查记录无效。');
  if (!validateProfile(value.ruleProfile, { allowBuiltIn: true }).ok || !['basic', 'apa', 'custom'].includes(value.reviewOptions?.mode)) throw new Error('审查记录中的检查规则无效。');
  if (!Array.isArray(value.reviews) || value.reviews.length > 256 || value.reviews.some(entry => !/^[a-f0-9]{64}$/.test(entry.key) || entry.record?.version !== 1 || !Number.isSafeInteger(entry.record.revision) || !Array.isArray(entry.record.history) || !entry.record.states || typeof entry.record.states !== 'object' || Array.isArray(entry.record.states) || Object.values(entry.record.states).some(state => !['open', 'resolved', 'ignored'].includes(state.status) || typeof state.note !== 'string'))) throw new Error('人工复核记录无效。');
  if (!value.results || typeof value.results !== 'object' || Array.isArray(value.results)) throw new Error('审查结果无效。');
  return value;
}
class ReviewStore {
  constructor(userData) { this.directory = path.join(userData, 'review-results'); this.legacyDirectory = path.join(userData, 'projects'); this.pending = Promise.resolve(); }
  filename(sourceID) { if (!validSource(sourceID)) throw new Error('论文标识无效。'); return path.join(this.directory, sourceID.slice(7) + '.json'); }
  async load(sourceID) {
    const file = this.filename(sourceID);
    try {
      if ((await fs.stat(file)).size > MAX_RECORD) throw new Error('审查记录过大。');
      const record = validate(JSON.parse(await fs.readFile(file, 'utf8')));
      if (record.sourceID !== sourceID) throw new Error('审查记录与论文不一致。');
      return { record };
    } catch (error) {
      if (error.code !== 'ENOENT') return { record: null, corrupt: true };
    }
    // Read old saved projects without writing or deleting anything. Migration commits only on Save.
    let files; try { files = await fs.readdir(this.legacyDirectory); } catch (error) { if (error.code === 'ENOENT') return { record: null }; throw error; }
    let latest = null;
    for (const name of files.filter(name => /^[a-f0-9-]{36}\.citerev$/.test(name))) {
      try {
        const file = path.join(this.legacyDirectory, name);
        if ((await fs.stat(file)).size > 160 * 1024 * 1024) continue;
        const old = JSON.parse(await fs.readFile(file, 'utf8'));
        if (old.document?.sourceID !== sourceID && 'sha256:' + old.source?.sha256 !== sourceID) continue;
        const record = validate({ schemaVersion: 1, sourceID, fileName: old.source?.name || old.document.fileName || '', revision: 0, savedAt: old.updatedAt, parserVersion: old.parserVersion, ruleProfile: old.ruleProfile, reviewOptions: old.reviewOptions, reviews: old.reviews, results: old.snapshot ? { report: old.snapshot } : {} });
        if (!latest || record.savedAt > latest.savedAt) latest = record;
      } catch (_) { /* Preserve unsupported or corrupt legacy data unchanged. */ }
    }
    return { record: latest, legacy: !!latest };
  }
  save(input) {
    const task = this.pending.then(async () => {
      const candidate = validate({ ...input, schemaVersion: 1 }), current = await this.load(candidate.sourceID);
      if (candidate.revision !== (current.record?.revision || 0)) throw new Error('该论文的本地记录已更新，请重新导入后再保存。');
      const record = validate({ ...candidate, revision: candidate.revision + 1, savedAt: new Date().toISOString() });
      await fs.mkdir(this.directory, { recursive: true });
      const file = this.filename(record.sourceID), temporary = file + '.' + randomUUID() + '.tmp';
      if (current.corrupt) await fs.copyFile(file, file + '.corrupt-' + randomUUID());
      try { await fs.writeFile(temporary, JSON.stringify(record), { flag: 'wx', mode: 0o600 }); await fs.rename(temporary, file); }
      finally { await fs.rm(temporary, { force: true }); }
      return { revision: record.revision, savedAt: record.savedAt };
    });
    this.pending = task.catch(() => {}); return task;
  }
}
module.exports = { ReviewStore, validate, dataOnly, validSource, hash, MAX_FILE };
