const {contextBridge, ipcRenderer, webUtils} = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  call: (name, data) => ipcRenderer.invoke('app:'+name, data),
  filePath: file => webUtils.getPathForFile(file),
  onState: fn => ipcRenderer.on('state', (_, state) => fn(state)),
  onRestoreError: fn => ipcRenderer.on('restore-error',(_,message)=>fn(message)),
  onLighting:fn=>ipcRenderer.on('lighting-status',(_,state)=>fn(state)),
  onPanels: fn => ipcRenderer.on('panel-status',(_,state)=>fn(state))
});
