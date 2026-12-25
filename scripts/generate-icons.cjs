'use strict';
// Convert the shared logo into native icon containers without changing artwork.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
if (process.platform !== 'darwin') throw new Error('Icon generation requires macOS sips/iconutil; generated assets are committed for Windows builds.');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'web/logo.png');
const assets = path.join(root, 'assets');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'citerev-icons-'));
function png(size, destination) { execFileSync('/usr/bin/sips', ['-z', String(size), String(size), source, '--out', destination], { stdio: 'ignore' }); }
try {
  fs.copyFileSync(source, path.join(assets, 'icon.png'));
  const iconset = path.join(temp, 'CiteRev.iconset'); fs.mkdirSync(iconset);
  for (const size of [16, 32, 128, 256, 512]) {
    png(size, path.join(iconset, `icon_${size}x${size}.png`));
    png(size * 2, path.join(iconset, `icon_${size}x${size}@2x.png`));
  }
  execFileSync('/usr/bin/iconutil', ['-c', 'icns', iconset, '-o', path.join(assets, 'icon.icns')]);
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const images = sizes.map(size => { const file = path.join(temp, size + '.png'); png(size, file); return fs.readFileSync(file); });
  const header = Buffer.alloc(6 + sizes.length * 16); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  images.forEach((image, index) => {
    const entry = 6 + index * 16, size = sizes[index];
    header[entry] = header[entry + 1] = size === 256 ? 0 : size;
    header.writeUInt16LE(1, entry + 4); header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(image.length, entry + 8); header.writeUInt32LE(offset, entry + 12); offset += image.length;
  });
  fs.writeFileSync(path.join(assets, 'icon.ico'), Buffer.concat([header, ...images]));
  console.log('Native CiteRev icons: macOS 16–1024 px, Windows 16–256 px, shared PNG.');
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
