const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  setIgnoreMouseEvents: (ignore, options) =>
    ipcRenderer.send('set-ignore-mouse-events', ignore, options),
  getCursorPos: () => ipcRenderer.invoke('get-cursor-pos'),
  onPetCommand: (callback) => {
    ipcRenderer.on('pet-command', (_event, command) => callback(command));
  },
  onWorkAreaUpdated: (callback) => {
    ipcRenderer.on('workarea-updated', (_event, area) => callback(area));
  }
});
