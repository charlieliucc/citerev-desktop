'use strict';
const { ReviewStore } = require('./review-store');
const { SourceRegistry, SourceTracker } = require('./source-tracker');
function installReviews({ app, ipcMain, trusted }) {
  const store = new ReviewStore(app.getPath('userData')), sources = new SourceRegistry(), trackers = new Map(), registered = new Set();
  function own(contents) {
    if (registered.has(contents.id)) return;
    registered.add(contents.id);
    contents.once('destroyed', () => { trackers.get(contents.id)?.close(); trackers.delete(contents.id); sources.release(contents.id); registered.delete(contents.id); });
  }
  ipcMain.handle('source:registerFile', async (event, file) => { trusted(event); own(event.sender); return file ? sources.register(file, event.sender.id) : null; });
  ipcMain.handle('review:request', async (event, input) => {
    trusted(event); own(event.sender);
    switch (input?.action) {
      case 'load': return store.load(input.sourceID);
      case 'save': return store.save(input.record);
      case 'readSource': return sources.read(input.token, event.sender.id);
      case 'watch': {
        trackers.get(event.sender.id)?.close(); trackers.delete(event.sender.id);
        if (!input.token) return true;
        const file = sources.get(input.token, event.sender.id).file;
        const tracker = new SourceTracker(file, input.sourceID.slice(7), change => { if (!event.sender.isDestroyed()) event.sender.send('review:sourceChanged', { sourceID: input.sourceID, ...change }); });
        trackers.set(event.sender.id, tracker); tracker.check(); return true;
      }
      case 'checkSource': await trackers.get(event.sender.id)?.check(); return true;
      default: throw new Error('未知审查记录操作。');
    }
  });
  app.on('before-quit', () => { for (const tracker of trackers.values()) tracker.close(); });
  return { store, sources, trackers };
}
module.exports = { installReviews };
