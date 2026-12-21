// The launcher page talks to the app through this small, fixed set of calls. Game pages get the same set,
// so the in-game menu can offer "Back to launcher" and fullscreen when running in the desktop app.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pnDesktop', {
  info: () => ipcRenderer.invoke('info'),
  host: () => ipcRenderer.send('host'),
  join: v => ipcRenderer.send('join', v),
  copy: v => ipcRenderer.send('copy', v),
  open: v => ipcRenderer.send('open', v),
  fullscreen: () => ipcRenderer.send('fullscreen'),
  launcher: () => ipcRenderer.send('launcher'),
  lockMouse: () => ipcRenderer.send('lockMouse'),
  onStatus: f => ipcRenderer.on('status', (e, d) => f(d))
});
