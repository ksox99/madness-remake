// Bridge for the music player: the page can ask to pick a folder and to (re)scan it, nothing else.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bleedoutMusic', {
  pick: () => ipcRenderer.invoke('music:pick'),
  scan: () => ipcRenderer.invoke('music:scan'),
});
