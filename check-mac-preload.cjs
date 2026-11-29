const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',{platform:'darwin',call:name=>ipcRenderer.invoke('test:call',name),onState:()=>{},onRestoreError:()=>{},onLighting:()=>{},onPanels:()=>{},filePath:()=>''});
