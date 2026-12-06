const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bridge', {
  info: () => ipcRenderer.sendSync('info'),
  onSys: (cb) => ipcRenderer.on('sys', (e, d) => cb(d)),
  onCmd: (cb) => ipcRenderer.on('cmd', (e, d) => cb(d)),
  capture: (on, modal) => ipcRenderer.send('capture', !!on, !!modal),
  menu: () => ipcRenderer.send('menu'),
});
