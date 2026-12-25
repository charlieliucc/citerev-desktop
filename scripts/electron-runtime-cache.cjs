'use strict';
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

function systemCacheRoot() {
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Caches');
  if (process.platform === 'win32') return process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache');
}
const cacheDirectory = path.resolve(process.env.CITEREV_ELECTRON_CACHE_DIR || path.join(systemCacheRoot(), 'citerev-desktop', 'electron'));

function legacyCacheRoot(platform = process.platform, root = systemCacheRoot()) {
  return platform === 'win32' ? path.join(root, 'electron', 'Cache') : path.join(root, 'electron');
}

async function matchesChecksum(file, expected) {
  try {
    const hash = crypto.createHash('sha256');
    for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
    return hash.digest('hex') === expected;
  } catch (error) {
    if (['ENOENT', 'EISDIR'].includes(error.code)) return false;
    throw error;
  }
}

async function candidates(root, filename) {
  const files = [path.join(root, filename)];
  try {
    for (const entry of await fsp.readdir(root, { withFileTypes: true })) {
      if (entry.isDirectory()) files.push(path.join(root, entry.name, filename));
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  return files;
}

async function prepareRuntime({
  platform, arch,
  version = require('electron/package.json').version,
  checksums = require('electron/checksums.json'),
  directory = cacheDirectory,
  searchRoots = [process.env.electron_config_cache, legacyCacheRoot()].filter(Boolean),
  download = details => require('@electron/get').downloadArtifact(details),
  log = console.log
}) {
  // A universal macOS build consumes both architecture-specific ZIPs.
  if (platform === 'darwin' && arch === 'universal') {
    for (const target of ['arm64', 'x64']) await prepareRuntime({ platform, arch: target, version, checksums, directory, searchRoots, download, log });
    return directory;
  }
  const filename = `electron-v${version}-${platform}-${arch}.zip`;
  const expected = checksums[filename];
  if (!/^[a-f0-9]{64}$/.test(expected || '')) throw new Error(`缺少 Electron 官方校验值：${filename}`);
  const target = path.join(directory, filename);
  if (await matchesChecksum(target, expected)) {
    log(`Electron cache hit: ${filename} (SHA-256 verified)`);
    return directory;
  }

  let source;
  for (const root of searchRoots) {
    for (const file of await candidates(root, filename)) {
      if (await matchesChecksum(file, expected)) { source = file; break; }
    }
    if (source) break;
  }
  if (source) {
    log(`Electron cache import: ${filename} (SHA-256 verified)`);
  } else {
    log(`Electron cache miss: downloading ${filename}`);
    // Local official checksums avoid @electron/get's per-build SHASUMS request.
    source = await download({ version, platform, arch, artifactName: 'electron', checksums });
  }
  await fsp.mkdir(directory, { recursive: true });
  const temporary = target + '.' + crypto.randomUUID() + '.tmp';
  try {
    await fsp.copyFile(source, temporary);
    if (!await matchesChecksum(temporary, expected)) throw new Error(`Electron ZIP 校验失败：${filename}`);
    await fsp.rename(temporary, target);
  } finally {
    await fsp.rm(temporary, { force: true });
  }
  return directory;
}

module.exports = { cacheDirectory, legacyCacheRoot, prepareRuntime };
