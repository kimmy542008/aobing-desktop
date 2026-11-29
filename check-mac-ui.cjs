// UI capability check on the build host; does not verify macOS native behavior.
const {app,BrowserWindow,ipcMain}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'aobing-mac-ui-')));
app.disableHardwareAcceleration();
const state={...require('./state-store').load(path.join(app.getPath('userData'),'library.json')),displays:[{id:1,width:1920,height:1080,label:'显示器 1'}],playing:false};
ipcMain.handle('test:call',(_,name)=>({ok:true,data:name==='state'?state:name==='lighting-status'?{running:false,config:require('./lighting-effects').normalize()}:null}));
app.whenReady().then(async()=>{
 const w=new BrowserWindow({show:false,width:1280,height:820,webPreferences:{preload:path.join(__dirname,'check-mac-preload.cjs'),contextIsolation:true,sandbox:true}});
 const errors=[];w.webContents.on('console-message',details=>{if(details.level==='error')errors.push(details.message);});
 await w.loadFile('index.html');await new Promise(resolve=>setTimeout(resolve,500));
 const report=await w.webContents.executeJavaScript(`({platform:window.desktop.platform,hidden: ['lighting','panels'].every(x=>document.querySelector('[data-view="'+x+'"]').hidden),fullscreenDisabled:document.getElementById('fullscreenPause').disabled,about:document.querySelector('#settingsView .settings-card p').textContent,author:document.querySelector('.home-author').textContent,displayCount:document.querySelectorAll('#display option').length,overflow:document.documentElement.scrollWidth>innerWidth})`);
 report.errors=errors;
 if(!report.hidden||!report.fullscreenDisabled||!report.about.includes('Mac Intel')||!report.author.includes('Rios敖丙')||report.displayCount!==1||report.overflow||errors.length)throw Error(JSON.stringify(report));
 fs.writeFileSync(path.join(__dirname,'installer','mac-ui-check.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));app.quit();
}).catch(error=>{console.error(error);process.exitCode=1;app.quit();});
