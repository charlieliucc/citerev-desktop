'use strict';
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { hash, MAX_FILE } = require('./review-store');
class SourceRegistry {
  constructor() { this.sources = new Map(); }
  async register(file, owner) {
    if (typeof file !== 'string' || !path.isAbsolute(file) || !/\.(docx|pdf)$/i.test(file)) throw new Error('请选择 Word 或 PDF 原文件。');
    const real = await fsp.realpath(file), stat = await fsp.stat(real);
    if (!stat.isFile() || stat.size > MAX_FILE || !stat.size) throw new Error('文件为空或超过 64 MB。');
    const token = randomUUID(); this.sources.set(token, { file: real, owner });
    return { token, name: path.basename(real), path: real };
  }
  get(token, owner) {
    const source = this.sources.get(token);
    if (!source || source.owner !== owner) throw new Error('原文件关联已失效，请重新选择文件。');
    return source;
  }
  async read(token, owner) {
    const source = this.get(token, owner), stat = await fsp.stat(source.file);
    if (!stat.isFile() || stat.size > MAX_FILE || !stat.size) throw new Error('文件为空或超过 64 MB。');
    const bytes = await fsp.readFile(source.file), after = await fsp.stat(source.file);
    if (stat.size !== after.size || stat.mtimeMs !== after.mtimeMs || bytes.length > MAX_FILE) throw new Error('文件仍在保存中，请稍后重试。');
    return { token, name: path.basename(source.file), bytes: new Uint8Array(bytes), sha256: hash(bytes) };
  }
  release(owner) { for (const [token, source] of this.sources) if (source.owner === owner) this.sources.delete(token); }
}
class SourceTracker {
  constructor(file, baseline, onChange, { interval = 1500, debounce = 700 } = {}) {
    this.file = file; this.baseline = baseline; this.onChange = onChange; this.last = baseline; this.closed = false; this.debounce = debounce;
    // Poll the path rather than an inode: Word often saves by atomically replacing the file.
    this.listener = () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.check(), debounce); };
    fs.watchFile(file, { persistent: false, interval }, this.listener);
  }
  async check() {
    if (this.closed || this.busy) return;
    this.busy = true;
    try {
      const stat = await fsp.stat(this.file);
      if (this.debounce > 0 && Date.now() - stat.mtimeMs < this.debounce) { this.listener(); return; }
      if (!stat.isFile() || stat.size > MAX_FILE) throw Object.assign(new Error('原文件无法读取或超过 64 MB'), { code: 'UNREADABLE' });
      const bytes = await fsp.readFile(this.file), after = await fsp.stat(this.file);
      if (stat.size !== after.size || stat.mtimeMs !== after.mtimeMs) { this.listener(); return; }
      this.notify(hash(bytes));
    } catch (error) { this.notify(error.code === 'ENOENT' ? 'missing' : 'unreadable'); }
    finally { this.busy = false; }
  }
  notify(value) {
    if (this.closed || value === this.last) return;
    this.last = value;
    this.onChange({ status: value === this.baseline ? 'current' : value === 'missing' ? 'missing' : value === 'unreadable' ? 'unreadable' : 'changed' });
  }
  close() { this.closed = true; clearTimeout(this.timer); fs.unwatchFile(this.file, this.listener); }
}
module.exports = { SourceRegistry, SourceTracker };
