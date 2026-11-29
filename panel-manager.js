const fs=require('node:fs');const path=require('node:path');const {spawn,execFile}=require('node:child_process');
const definitions=[{id:'jonsbo-serial',label:'乔思伯长条屏',transport:'serial',vid:'33C3',pid:'F101'},{id:'jonsbo-usb',label:'乔思伯方形屏',transport:'sdk',vid:'345F',pid:'9132'}];
const {normalize:normalizeCrop}=require('./panel-crop');
function normalize(config){
 if(config?.sourceId){if(!/^window:\d+:\d+$/.test(config.sourceId))throw Error('请选择有效的软件窗口');return {sourceId:config.sourceId,sourceName:String(config.sourceName||'软件窗口').slice(0,256),path:null,fit:['cover','contain','fill'].includes(config.fit)?config.fit:'contain',rotation:[0,90,180,270].includes(Number(config.rotation))?Number(config.rotation):0,crop:normalizeCrop(config.crop)};}
 if(!config||typeof config.path!=='string'||!path.isAbsolute(config.path)||!fs.existsSync(config.path)||!fs.statSync(config.path).isFile())throw Error('请先选择存在的本地图片或视频。');
 if(!/\.(mp4|m4v|mov|webm|png|jpg|jpeg|bmp|webp|gif)$/i.test(config.path))throw Error('暂不支持这种素材格式。');
 return {path:config.path,fit:['cover','contain','fill'].includes(config.fit)?config.fit:'contain',rotation:[0,90,180,270].includes(Number(config.rotation))?Number(config.rotation):0,crop:normalizeCrop(config.crop)};
}
class PanelManager {
 constructor(options){this.options=options;this.sessions=new Map();this.pending=new Set();this.devices=[];this.vendorRunning=false;this.errors={};}
 changed(){this.options.onChange?.();}
 async scan(){
  if(process.platform!=='win32'){this.devices=[];this.changed();return this.status();}
  const script="[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false);$d=@(Get-CimInstance Win32_PnPEntity | Where-Object {$_.PNPDeviceID -match '^USB\\\\VID_(33C3&PID_F101|345F&PID_9132)' -and $_.ConfigManagerErrorCode -eq 0} | Select-Object Name,PNPDeviceID);@{devices=$d;vendorRunning=(@(Get-Process -Name JONSBO-AIO -ErrorAction SilentlyContinue).Count -gt 0)}|ConvertTo-Json -Compress -Depth 4";
  const raw=await new Promise((resolve,reject)=>execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:15000,encoding:'utf8'},(e,out)=>e?reject(e):resolve(out)));
  const data=JSON.parse(raw.replace(/^\uFEFF/,''));this.vendorRunning=!!data.vendorRunning;const detected=data.devices||[];
  this.devices=definitions.map(d=>{const matches=detected.filter(p=>p.PNPDeviceID.toUpperCase().includes('VID_'+d.vid+'&PID_'+d.pid));const serial=matches.find(p=>/\(COM\d+\)/i.test(p.Name||''));return {...d,connected:d.transport==='serial'?!!serial:matches.length>0,address:d.transport==='serial'?serial?.Name.match(/\((COM\d+)\)/i)?.[1]:path.join(process.env.LOCALAPPDATA,'JONSBO-AIO','dll','x64','MSDISPLAYSDKWRRAPER.dll'),sdkInstalled:d.transport!=='sdk'||fs.existsSync(path.join(process.env.LOCALAPPDATA,'JONSBO-AIO','dll','x64','MSDISPLAYSDKWRRAPER.dll'))};});
  this.changed();return this.status();
 }
 status(){return {devices:this.devices.map(d=>({...d,running:this.sessions.get(d.id)?.ready||false,frames:this.sessions.get(d.id)?.frames||0,details:this.sessions.get(d.id)?.details,error:this.errors[d.id]||null,busy:this.pending.has(d.id)})),vendorRunning:this.vendorRunning};}
 async start(id,input){
  if(process.platform!=='win32')throw Error('此版本的乔思伯副屏接口仅支持 Windows；Mac 普通外接显示器可在壁纸库中设置。');
  if(this.pending.has(id))throw Error('该副屏正在切换，请稍候。');const config=normalize(input);this.pending.add(id);this.changed();
  try{
   await this.scan();const device=this.devices.find(d=>d.id===id);if(!device?.connected)throw Error('未检测到这块副屏，请检查 USB 连接。');if(!device.sdkInstalled)throw Error('未找到已安装的乔思伯显示 SDK，请保留 JONSBO-AIO 安装目录和驱动。');if(this.vendorRunning)throw Error('请先从托盘退出乔思伯 JONSBO-AIO，避免两个软件争抢屏幕。');
   await this.stop(id);delete this.errors[id];
   const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawn(this.options.executable,[...(this.options.packaged?[]:[this.options.appPath]),'--panel-worker'],{windowsHide:true,env,stdio:['ignore','ignore','pipe','ipc']});
   const session={child,ready:false,frames:0,details:null};this.sessions.set(id,session);
   await new Promise((resolve,reject)=>{
    let settled=false;const timer=setTimeout(()=>{if(!settled){settled=true;child.kill();reject(Error('副屏连接超时，请检查连接和原厂软件占用。'));}},25000);
    function rejectOnce(error){if(!settled){settled=true;clearTimeout(timer);reject(error);}}
    child.on('message',message=>{
     if(message.type==='boot'&&child.connected)child.send({type:'start',config:{...config,transport:device.transport,address:device.address,runtimeDirectory:this.options.profile}},()=>{});
     if(message.type==='ready'){session.ready=true;session.details=message.details;session.frames=message.frames;clearTimeout(timer);if(!settled){settled=true;resolve();}this.changed();}
     if(message.type==='status'){session.frames=message.frames;}
     if(message.type==='error'){const error=Error(message.error);this.errors[id]=error.message;rejectOnce(error);this.changed();}
    });
    child.on('error',rejectOnce);child.on('exit',()=>{if(this.sessions.get(id)===session){this.sessions.delete(id);if(!this.errors[id]&&session.ready)this.errors[id]='副屏播放已结束，请重新应用。';this.changed();}rejectOnce(Error('副屏播放进程启动失败，请检查驱动和素材。'));});
   });
   return config;
  }finally{this.pending.delete(id);this.changed();}
 }
 async stop(id){const session=this.sessions.get(id);if(!session)return;this.sessions.delete(id);await new Promise(resolve=>{let finished=false;const done=()=>{if(!finished){finished=true;resolve();}};session.child.once('exit',done);if(session.child.connected)session.child.send({type:'stop'},()=>{});const timer=setTimeout(()=>{session.child.kill();done();},2500);timer.unref();});this.changed();}
 async stopAll(){await Promise.all([...this.sessions.keys()].map(id=>this.stop(id)));}
}
module.exports={PanelManager,normalize};
