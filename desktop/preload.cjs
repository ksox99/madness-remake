// Bridge for the music player: the page can ask to pick a folder and to (re)scan it, nothing else.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bleedoutMusic', {
  pick: () => ipcRenderer.invoke('music:pick'),
  scan: () => ipcRenderer.invoke('music:scan'),
});
// performance log: written to the Downloads folder
contextBridge.exposeInMainWorld('bleedoutLog', {
  save: (name, text) => ipcRenderer.invoke('log:save', name, text),
});
// window controls for the pause menu
contextBridge.exposeInMainWorld('bleedoutWindow', {
  toggleFullscreen: () => ipcRenderer.invoke('win:fullscreen'),
  lockState: (on) => ipcRenderer.send('cursor:lock', !!on),
  relock: () => ipcRenderer.send('cursor:relock'),
  info: () => ipcRenderer.invoke('sys:info'),
  quit: () => ipcRenderer.send('app:quit'),
  setVsync: (on) => ipcRenderer.send('app:vsync', !!on),
});
