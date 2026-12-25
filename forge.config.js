const { FuseV1Options, FuseVersion } = require('@electron/fuses');
const path = require('node:path');
const { verify } = require('./scripts/sync-web.cjs');
const { cacheDirectory, prepareRuntime } = require('./scripts/electron-runtime-cache.cjs');
module.exports = {
  outDir: process.env.CITEREV_DESKTOP_OUT_DIR || 'out',
  packagerConfig: {
    electronZipDir: cacheDirectory,
    name: 'Citerev', executableName: 'citerev', appBundleId: 'com.ccliu.citationreviewer', asar: true, buildVersion: '20261225',
    icon: path.join(__dirname, 'assets', 'icon'), appCategoryType: 'public.app-category.productivity',
    extendInfo: { CFBundleDisplayName: 'Citerev', CFBundleName: 'Citerev', CFBundleDevelopmentRegion: 'en', LSHasLocalizedDisplayName: true },
    extraResource: ['en', 'zh', 'zh-Hans', 'zh-Hant'].map(locale => path.join(__dirname, 'assets', 'locales', `${locale}.lproj`)),
    ignore: [/^\/out(?:\/|$)/, /^\/tests(?:\/|$)/, /^\/scripts(?:\/|$)/, /^\/\.web-staging(?:\/|$)/, /\.DS_Store$/],
    osxSign: process.env.APPLE_SIGN_IDENTITY ? { identity: process.env.APPLE_SIGN_IDENTITY } : { identity: '-', identityValidation: false, preAutoEntitlements: false, optionsForFile: () => ({ hardenedRuntime: false, timestamp: 'none' }) },
    ...(process.env.APPLE_ID && process.env.APPLE_APP_SPECIFIC_PASSWORD && process.env.APPLE_TEAM_ID ? { osxNotarize: { appleId: process.env.APPLE_ID, appleIdPassword: process.env.APPLE_APP_SPECIFIC_PASSWORD, teamId: process.env.APPLE_TEAM_ID } } : {})
  },
  rebuildConfig: {},
  hooks: { preStart: async () => { verify(); }, prePackage: async (_config, platform, arch) => { verify(); await prepareRuntime({ platform, arch }); } },
  makers: [
    { name: '@electron-forge/maker-zip', platforms: ['win32', 'darwin'] },
    { name: '@electron-forge/maker-dmg', platforms: ['darwin'], config: { format: 'ULFO', icon: path.join(__dirname, 'assets', 'icon.icns') } },
    // CITEREV_WINDOWS_ZIP_ONLY keeps release builds to a standalone ZIP and skips the Squirrel Setup.exe.
    ...(process.env.CITEREV_WINDOWS_ZIP_ONLY ? [] : [{ name: '@electron-forge/maker-squirrel', platforms: ['win32'], config: { name: 'citerev', setupIcon: path.join(__dirname, 'assets', 'icon.ico'), iconUrl: 'https://raw.githubusercontent.com/charlieliucc/citerev-desktop/main/assets/icon.ico', ...(process.env.WINDOWS_CERTIFICATE_FILE ? { certificateFile: process.env.WINDOWS_CERTIFICATE_FILE, certificatePassword: process.env.WINDOWS_CERTIFICATE_PASSWORD } : {}) } }])
  ],
  plugins: [{ name: '@electron-forge/plugin-fuses', config: {
    version: FuseVersion.V1, [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableCookieEncryption]: true, [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false, [FuseV1Options.OnlyLoadAppFromAsar]: true
  } }]
};
