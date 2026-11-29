// Read-only Electron foreground-process probe. No colors are changed.
const {app,BrowserWindow}=require('electron');const fs=require('node:fs');const path=require('node:path');
app.setPath('userData',path.join(app.getPath('temp'),'aobing-winrt-lighting-probe'));
let window,session;
app.whenReady().then(async()=>{
 const lighting=require('./winrt-lighting');
 window=new BrowserWindow({width:720,height:360,title:'敖丙桌面 · Windows 灯控检测',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
 await window.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<html style="background:#0d1c2d;color:#eaf5ff;font:18px Microsoft YaHei"><body style="padding:35px"><h2>Windows 灯控检测</h2><p>正在当前窗口进程读取灯控授权状态，不修改灯光颜色。</p></body></html>'));
 window.show();window.focus();await new Promise(resolve=>setTimeout(resolve,600));
 const deviceId=process.env.AOBING_LIGHTING_ID;if(!deviceId)throw Error('Set AOBING_LIGHTING_ID to the Windows LampArray ID');
 const selector=lighting.selector();session=await lighting.open(deviceId);const samples=[];
 if(process.env.AOBING_LIGHTING_TEST==='1'){session.requestControl();const started=performance.now();for(let i=0;i<600;i++){const rgb=require('./lighting-effects').frame({effect:'ice',brightness:.5},(performance.now()-started)/1000);session.setColor({r:rgb[0],g:rgb[1],b:rgb[2]});if(i%60===0)samples.push({focused:window.isFocused(),...session.status()});await new Promise(resolve=>setTimeout(resolve,50));}}
 for(let i=0;i<5;i++){samples.push({time:Date.now(),focused:window.isFocused(),...session.status()});await new Promise(resolve=>setTimeout(resolve,600));}
 const report={selector,samples};fs.writeFileSync(path.join(__dirname,'winrt-lighting-probe.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));session.close();session=null;app.quit();
}).catch(error=>{fs.writeFileSync(path.join(__dirname,'winrt-lighting-probe-error.json'),JSON.stringify({error:error.message,stack:error.stack},null,2));console.error(error);session?.close();app.quit();process.exitCode=1;});
