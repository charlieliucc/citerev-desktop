'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const subscribe = (channel, callback) => {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};
contextBridge.exposeInMainWorld('electronAPI', {
  getLocale: () => ipcRenderer.invoke('interface:getLocale'),
  setLocale: locale => ipcRenderer.invoke('interface:setLocale', locale),
  onLocaleChanged: callback => subscribe('interface:localeChanged', callback),
  importRuleFile: () => ipcRenderer.invoke('rule:import'),
  getRuleRuntimeBundle: () => ipcRenderer.invoke('rule:getRuntimeBundle'),
  setActiveProfile: id => ipcRenderer.invoke('rule:setActive', id),
  importRuleProfile: profile => ipcRenderer.invoke('rule:importProfile', profile),
  deleteRuleProfile: id => ipcRenderer.invoke('rule:delete', id),
  exportRuleProfile: id => ipcRenderer.invoke('rule:export', id),
  exportReportPdf: snapshot => ipcRenderer.invoke('report:exportPdf', snapshot),
  exportReportWord: snapshot => ipcRenderer.invoke('report:exportWord', snapshot),
  reviewRequest: request => ipcRenderer.invoke('review:request', request),
  registerSourceFile: file => ipcRenderer.invoke('source:registerFile', webUtils.getPathForFile(file)),
  onSourceChanged: callback => subscribe('review:sourceChanged', callback),
  onReviewMenu: callback => subscribe('menu:review', callback),
  onProfilesUpdated: callback => subscribe('rule:updated', callback),
  onMenuImportWord: callback => subscribe('menu:importWord', callback)
});
