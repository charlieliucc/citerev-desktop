'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'web');
const lockFile = path.join(root, 'web-source.json');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
function entries(directory, prefix = '') {
  return fs.readdirSync(directory, { withFileTypes: true }).filter(entry => entry.name !== '.DS_Store').sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0).flatMap(entry => {
    const relative = prefix + entry.name;
    if (entry.isSymbolicLink()) throw new Error('Web 资源不能包含符号链接：' + relative);
    return entry.isDirectory() ? entries(path.join(directory, entry.name), relative + '/') : [{ path: relative, sha256: hash(fs.readFileSync(path.join(directory, entry.name))) }];
  });
}
function checkResources(directory) {
  for (const file of ['index.html', 'settings.html', 'js/settings-page.js', 'css/settings-page.css', 'js/rule-storage.js', 'JSON_RULE_GUIDE.md', 'full-check.html', 'format-only.html', 'verify.html', 'distribution.html', 'js/journal-catalog-2025.js', 'js/journal-index.js', 'report.html', 'js/i18n.js', 'js/i18n-en-US.js', 'js/consistency-engine.js', 'js/citation-tokens.js', 'js/review-modes.js', 'js/analysis-worker.js', 'js/rule-profile.js', 'js/rule-runtime.js', 'js/rule-worker.js', 'js/desktop-bridge.js', 'js/ui-interactions.js', 'js/rich-text.js', 'vendor/dompurify/purify.min.js', 'vendor/dompurify/LICENSE', 'vendor/tinyld/tinyld.js', 'vendor/tinyld/LICENSE', 'vendor/pdfjs/pdf.mjs', 'vendor/pdfjs/pdf.worker.mjs', 'vendor/pdfjs/cmaps/GBK-EUC-H.bcmap', 'vendor/pdfjs/cmaps/Adobe-GB1-UCS2.bcmap', 'verifier/verifier.js', 'verifier/verifier.css', 'verifier/vendor/citation.min.js']) {
    if (!fs.existsSync(path.join(directory, file))) throw new Error('缺少 Web 资源：' + file);
  }
}
function verify() {
  const lock = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
  const files = entries(target);
  if (JSON.stringify(files) !== JSON.stringify(lock.files) || hash(JSON.stringify(files)) !== lock.contentHash) throw new Error('Web 资源与锁定清单不一致，请运行 npm run sync:web。');
  checkResources(target);
  return lock;
}
function publishSnapshot(staging, destination) {
  // Keep the resource directory itself in place. Replacing the whole directory
  // creates a missing-root window for running apps and conflicts with folder sync.
  fs.mkdirSync(destination, { recursive: true });
  const names = new Set(fs.readdirSync(staging));
  for (const name of names) {
    const source = path.join(staging, name), target = path.join(destination, name);
    const directory = fs.statSync(source).isDirectory();
    if (fs.existsSync(target) && fs.lstatSync(target).isDirectory() !== directory) fs.rmSync(target, { recursive: true, force: true });
    if (directory) publishSnapshot(source, target);
    else {
      if (fs.existsSync(target) && fs.readFileSync(source).equals(fs.readFileSync(target))) continue;
      const temporary = target + '.sync-tmp';
      try { fs.copyFileSync(source, temporary); fs.renameSync(temporary, target); }
      finally { fs.rmSync(temporary, { force: true }); }
    }
  }
  for (const name of fs.readdirSync(destination)) {
    if (!names.has(name)) fs.rmSync(path.join(destination, name), { recursive: true, force: true });
  }
}
function sync(source = process.env.CITEREV_WEB_DIR || path.resolve(root, '..', 'citerev-web')) {
  source = path.resolve(source);
  if (source === target || source.startsWith(target + path.sep)) throw new Error('共同源不能指向生成目录。');
  const staging = path.join(root, '.web-staging');
  fs.rmSync(staging, { recursive: true, force: true }); fs.mkdirSync(staging);
  try {
    for (const item of fs.readdirSync(source, { withFileTypes: true })) {
      // Only the two user-facing rule guides belong in the app.
      if (item.isFile() && /\.md$/i.test(item.name) && !['JSON_RULE_GUIDE.md', 'JSON_RULE_GUIDE.en-US.md'].includes(item.name)) continue;
      if (item.isFile() && /^[a-z0-9][a-z0-9._-]*\.(?:html|png|svg|ico|txt|md)$/i.test(item.name) || item.isFile() && /^LICENSE/.test(item.name) || item.isDirectory() && ['js', 'css', 'vendor', 'verifier'].includes(item.name)) fs.cpSync(path.join(source, item.name), path.join(staging, item.name), { recursive: true, filter: entry => path.basename(entry) !== '.DS_Store' });
    }
    checkResources(staging);
    const files = entries(staging);
    let commit = 'unknown', dirtyFiles = [];
    try {
      commit = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
      dirtyFiles = execFileSync('git', ['-C', source, 'status', '--porcelain'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
    } catch (_) { /* An exported source tree still has an exact content fingerprint. */ }
    const lock = { repository: 'https://github.com/charlieliucc/citerev-web', baseCommit: commit, sourceDirty: dirtyFiles.length > 0, dirtyFiles, contentHash: hash(JSON.stringify(files)), files };
    publishSnapshot(staging, target);
    fs.writeFileSync(lockFile, JSON.stringify(lock, null, 2) + '\n');
    return verify();
  } finally { fs.rmSync(staging, { recursive: true, force: true }); }
}
if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const sourceIndex = args.indexOf('--source');
    const developmentSource = process.env.CITEREV_WEB_DIR || path.resolve(root, '..', 'citerev-web');
    const lock = args.includes('--verify') || args.includes('--development') && !fs.existsSync(developmentSource) ? verify() : sync(sourceIndex >= 0 ? args[sourceIndex + 1] : undefined);
    console.log(`Web source ${lock.baseCommit.slice(0, 8)}${lock.sourceDirty ? ' + working changes' : ''} · ${lock.files.length} files · ${lock.contentHash.slice(0, 12)}`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { verify, sync, publishSnapshot };
