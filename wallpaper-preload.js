const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',{onState:fn=>ipcRenderer.on('state',(_,state)=>fn(state))});
