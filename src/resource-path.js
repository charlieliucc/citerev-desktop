'use strict';
const path = require('node:path');
function isAppURL(value) {
  try { const url = new URL(value); return url.protocol === 'citerev:' && url.host === 'app' && !url.username && !url.password; } catch (_) { return false; }
}
function assetPath(root, value) {
  if (!isAppURL(value)) return null;
  try {
    const name = decodeURIComponent(new URL(value).pathname);
    if (name.includes('\\') || name.includes('\0')) return null;
    const target = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
    const relative = path.relative(root, target);
    return relative && relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative) ? target : null;
  } catch (_) { return null; }
}
module.exports = { assetPath, isAppURL };
