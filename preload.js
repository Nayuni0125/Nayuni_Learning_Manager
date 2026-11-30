const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopStore', {
  getItem(key) {
    return ipcRenderer.sendSync('store:get', key);
  },
  setItem(key, value) {
    return ipcRenderer.sendSync('store:set', key, value);
  },
  chooseBookPdf(bookId) {
    return ipcRenderer.invoke('book-pdf:choose', bookId);
  },
  readBookPdf(relativePath) {
    return ipcRenderer.invoke('book-pdf:read', relativePath);
  },
  saveBackup(payload) { return ipcRenderer.invoke('backup:save', payload); }
});
