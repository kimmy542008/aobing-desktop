const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('panelCapture',{ended:()=>ipcRenderer.send('panel-capture-ended')});
