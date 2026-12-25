'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, session, shell, net } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { RuleStore } = require('./rule-store');
const { normalizeSnapshot } = require('./report-snapshot');
const { assetPath, isAppURL } = require('./resource-path');
const { appDisplayName } = require('./app-name');
const { LanguagePreferences, text:localize } = require('./language');
let languagePreferences,locale='zh-CN';
const t=value=>localize(value,locale);
const dialogOptions=options=>({...options,...Object.fromEntries(['title','message','detail'].filter(key=>options[key]).map(key=>[key,t(options[key])])),...(options.buttons?{buttons:options.buttons.map(t)}:{})});
const { installReviews } = require('./review-ipc');
let displayName = 'Citerev';
const WEB_ROOT = path.join(__dirname, '..', 'web');
const PARTITION = 'citerev-desktop'; // Review drafts stay in memory; only an explicit Save writes results to disk.
const legacyData = path.join(app.getPath('appData'), '引用审查轻量版');
// Keep existing rules/settings in the same directory when the display name changes.
app.setPath('userData', fs.existsSync(legacyData) ? legacyData : path.join(app.getPath('appData'), '引用审查 CiteRev'));
if (process.env.CITEREV_SMOKE_TEST === '1' && !app.isPackaged && process.env.CITEREV_TEST_USER_DATA) app.setPath('userData', process.env.CITEREV_TEST_USER_DATA);
if (require('electron-squirrel-startup')) app.quit();
let store;
protocol.registerSchemesAsPrivileged([{ scheme: 'citerev', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
function trusted(event) {
  if (event.senderFrame !== event.sender.mainFrame || !isAppURL(event.senderFrame.url) || !BrowserWindow.fromWebContents(event.sender)) throw new Error('桌面操作来源无效。');
}
function protect(contents) {
  contents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  contents.on('will-frame-navigate', (event, details) => {
    // Electron versions differ in whether this argument is the URL or the details object.
    const url = typeof details === 'string' ? details : details?.url || event.url;
    if (!isAppURL(url) && url !== 'about:blank') { event.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); }
  });
  contents.on('will-attach-webview', event => event.preventDefault());
}
async function importRule(win) {
  try {
    const choice = await dialog.showOpenDialog(win, { title: t('导入 JSON 引用检查规则'), properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (choice.canceled) return { ok: false, canceled: true };
    const result = store.importFile(choice.filePaths[0]);
    BrowserWindow.getAllWindows().forEach(window => window.webContents.send('rule:updated'));
    return result;
  } catch (error) { return { ok: false, message: error.message }; }
}
async function exportReport(win, input, destination, format='pdf') {
  let printer;
  try {
    const snapshot = normalizeSnapshot(input);
    if(!['pdf','docx'].includes(format)||(format==='docx'&&!snapshot.reportScope))throw new Error('不支持的导出格式。');
    let output = destination;
    if (!output) {
      const base = (snapshot.fileName || 'CiteRev').replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
      const label=localize(snapshot.reportScope?(snapshot.reportScope==='format'?'格式检查':'引用检查')+'问题清单':'报告',snapshot.locale||locale);
      const choice = await dialog.showSaveDialog(win, { title: t('导出')+' '+label+' '+(format==='docx'?'Word':'PDF'), defaultPath: base + '-'+label+'.'+format, filters: [{ name: format==='docx'?'Word':'PDF', extensions: [format] }] });
      if (choice.canceled) return { ok: false, canceled: true };
      output = choice.filePath;
    }
    if (!output.toLowerCase().endsWith('.'+format)) output += '.'+format;
    printer = new BrowserWindow({ show: false, webPreferences: { partition: PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true } });
    protect(printer.webContents);
    await printer.loadURL('citerev://app/report.html?print=1');
    await printer.webContents.executeJavaScript('document.documentElement.classList.add("desktop-print");window.CitationI18n.setLocale('+JSON.stringify(snapshot.locale||locale)+',{persist:false,sync:false});window.CitationReportPage.applyReportSnapshot(' + JSON.stringify(snapshot) + ');window.CitationI18n.flush();document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))');
    let bytes;
    if(format==='docx'){
      const base64=await printer.webContents.executeJavaScript('(async()=>{const bytes=await window.CitationReviewExport.createDocx('+JSON.stringify(snapshot)+');let binary="";for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(binary);})()');
      bytes=Buffer.from(base64,'base64');
    }else bytes=await printer.webContents.printToPDF({ printBackground: true, pageSize: 'A4', preferCSSPageSize: true, margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 } });
    fs.writeFileSync(output, bytes);
    return { ok: true, path: output };
  } catch (error) { return { ok: false, message: error.message }; }
  finally { printer?.destroy(); }
}
function buildMenu(win) {
  const template = [];
  if (process.platform === 'darwin') template.push({ label: displayName, submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] });
  template.push({ label: '文件', submenu: [
    { label: '导入 Word / PDF', accelerator: 'CmdOrCtrl+O', click: () => win.webContents.send('menu:importWord') },
    { label: '保存审查进度', accelerator: 'CmdOrCtrl+S', click: () => win.webContents.send('menu:review', 'save') },
    { label: '文件批量检查', click: () => win.webContents.send('menu:review', 'batch') },
    { type: 'separator' },
    { label: '导入 JSON 规则', click: async () => {
      const result = await importRule(win);
      if (!result.ok && !result.canceled) await dialog.showMessageBox(win, dialogOptions({ type: 'error', title: '导入 JSON 规则', message: 'JSON 规则导入失败', detail: result.message }));
    } },
    { type: 'separator' }, { role: process.platform === 'darwin' ? 'close' : 'quit' }
  ] }, { label: '编辑', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
  { label: '视图', submenu: [{ role: 'reload' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }, ...(!app.isPackaged ? [{ role: 'toggleDevTools' }] : [])] },
  { label: '帮助', submenu: [{ label: `关于 ${displayName}`, click: () => dialog.showMessageBox(win, dialogOptions({ message: displayName, detail: `Desktop ${app.getVersion().replace(/\.0$/, '')} (20261225)\n共同功能源：citerev-web\n全文、格式和分布分析在本地完成。\n主动开始真伪检查或报告核验时会连接 Crossref / OpenAlex。` })) },
    { label: '访问官网', click: () => shell.openExternal('https://charlieliucc.github.io/citerev/') }] });
  const roles={about:'关于 '+displayName,hide:'隐藏 '+displayName,hideOthers:'隐藏其他',unhide:'全部显示',quit:'退出',close:'关闭',undo:'撤销',redo:'重做',cut:'剪切',copy:'复制',paste:'粘贴',selectAll:'全选',reload:'重新加载',resetZoom:'实际大小',zoomIn:'放大',zoomOut:'缩小',togglefullscreen:'切换全屏',toggleDevTools:'开发者工具'};
  function translate(items){for(const item of items){if(item.label)item.label=t(item.label);else if(roles[item.role])item.label=t(roles[item.role]);if(item.submenu)translate(item.submenu);}}
  translate(template);Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
function createWindow() {
  const win = new BrowserWindow({ width: 1280, height: 860, minWidth: 960, minHeight: 650, title: displayName, icon: path.join(__dirname, '..', 'assets', 'icon.png'), backgroundColor: '#f3f4f6',
    webPreferences: { partition: PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') } });
  // The shared Web page title must not replace the localized native app name.
  win.on('page-title-updated', event => event.preventDefault());
  win.webContents.on('will-prevent-unload', event => {
    const choice=dialog.showMessageBoxSync(win,dialogOptions({type:'question',title:'审查进度尚未保存',message:'仍有未保存的审查修改或正在运行的批量检查。',detail:'点击「保存审查进度」后才会写入本机。退出不会自动保存。',buttons:['继续审阅','不保存并退出'],defaultId:0,cancelId:0}));
    if(choice===1)event.preventDefault();
  });
  protect(win.webContents); buildMenu(win); win.loadURL('citerev://app/index.html'); return win;
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.whenReady().then(async () => {
  displayName = appDisplayName(app.getPreferredSystemLanguages());
  app.setName(displayName);
  languagePreferences=new LanguagePreferences(app.getPath('userData'),app.getPreferredSystemLanguages());locale=languagePreferences.locale;
  if (process.platform === 'darwin' && !app.isPackaged) app.dock.setIcon(path.join(__dirname, '..', 'assets', 'icon.png'));
  store = new RuleStore(app.getPath('userData'));
  const localSession = session.fromPartition(PARTITION);
  localSession.protocol.handle('citerev', request => {
    const file = assetPath(WEB_ROOT, request.url);
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  localSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  localSession.setPermissionCheckHandler(() => false);
  const reviews = installReviews({ app, ipcMain, trusted });
  ipcMain.handle('interface:getLocale',event=>{trusted(event);return locale;});
  ipcMain.handle('interface:setLocale',(event,value)=>{trusted(event);if(languagePreferences.set(value)){locale=value;for(const window of BrowserWindow.getAllWindows()){window.webContents.send('interface:localeChanged',locale);}const win=BrowserWindow.getAllWindows().find(window=>!window.isDestroyed());if(win)buildMenu(win);}return locale;});
  ipcMain.handle('rule:getRuntimeBundle', event => { trusted(event); return store.bundle(); });
  ipcMain.handle('rule:import', event => { trusted(event); return importRule(BrowserWindow.fromWebContents(event.sender)); });
  ipcMain.handle('rule:setActive', (event, id) => { trusted(event); const ok = store.setActive(id); if (ok) BrowserWindow.getAllWindows().forEach(window => window.webContents.send('rule:updated')); return ok; });
  for (const [channel, action] of [['rule:importProfile', profile => store.importProfile(profile)], ['rule:delete', id => store.remove(id)]]) {
    ipcMain.handle(channel, (event, payload) => {
      trusted(event);
      try { const result=action(payload); BrowserWindow.getAllWindows().forEach(window => window.webContents.send('rule:updated')); return result; }
      catch(error) { return { ok:false, message:error.message }; }
    });
  }
  ipcMain.handle('rule:export', async (event, id) => {
    trusted(event);
    try {
      const profile=store.profiles().find(item => item.id===id && item.id!=='apa7');
      if(!profile) throw new Error('请选择自定义规则导出。');
      const choice=await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), {title:t('导出 JSON 规则'),defaultPath:profile.id+'.json',filters:[{name:'JSON',extensions:['json']}]});
      if(choice.canceled) return {ok:false,canceled:true};
      const output=choice.filePath.toLowerCase().endsWith('.json')?choice.filePath:choice.filePath+'.json';
      fs.writeFileSync(output,JSON.stringify(profile,null,2)+'\n'); return {ok:true};
    } catch(error) { return {ok:false,message:error.message}; }
  });
  ipcMain.handle('report:exportPdf', (event, snapshot) => { trusted(event); return exportReport(BrowserWindow.fromWebContents(event.sender), snapshot); });
  ipcMain.handle('report:exportWord', (event, snapshot) => { trusted(event); return exportReport(BrowserWindow.fromWebContents(event.sender), snapshot, undefined, 'docx'); });
  if (process.env.CITEREV_SMOKE_TEST === '1' && !app.isPackaged) {
    await require(process.env.CITEREV_UNIFIED_SMOKE_TEST==='1'?'../tests/unified-checks-smoke.cjs':process.env.CITEREV_REVIEW_SMOKE_TEST==='1'?'../tests/reviews-smoke.cjs':'../tests/desktop-smoke.cjs').run({ app, createWindow, store, exportReport, localSession, reviews });
    return;
  }
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
}).catch(error => { console.error(error); app.exit(1); });
