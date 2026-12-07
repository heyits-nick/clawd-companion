const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bridge', {
  info: () => ipcRenderer.sendSync('info'),
  onSys: (cb) => ipcRenderer.on('sys', (e, d) => cb(d)),
  onCmd: (cb) => ipcRenderer.on('cmd', (e, d) => cb(d)),
  onSettings: (cb) => ipcRenderer.on('settings', (e, d) => cb(d)),
  capture: (on, modal) => ipcRenderer.send('capture', !!on, !!modal),
  menu: () => ipcRenderer.send('menu'),
  saveSettings: (patch) => ipcRenderer.send('saveSettings', patch),
  button: (which) => ipcRenderer.send('button', String(which)),
  openThread: (s) => ipcRenderer.send('openThread', s && { id: String(s.id || ''), cwd: String(s.cwd || ''), name: String(s.name || '') }),
});
