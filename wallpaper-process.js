const {app}=require('electron');
const {spawn}=require('node:child_process');
const path=require('node:path');const {log}=require('./diagnostics');
function createWallpaper(config){
 return new Promise((resolve,reject)=>{
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
  const directory=app.getPath('userData');log(directory,'wallpaper-start',{display:config.bounds,extension:path.extname(config.item.path).toLowerCase()});
  const child=spawn(process.execPath,[...(app.isPackaged?[]:[app.getAppPath()]),'--wallpaper-worker'],{windowsHide:true,env,stdio:['ignore','ignore','pipe','ipc']});
  let exited=false,settled=false,stderr='';const pending=new Map();let sequence=0;
  const send=data=>{if(child.connected)child.send(data,()=>{});};
  const timer=setTimeout(()=>{if(!settled){settled=true;child.kill();log(directory,'wallpaper-timeout',{stderr});reject(Error('壁纸启动超时。请在设置中导出诊断，检查视频编码、Windows 桌面承载层或系统拦截。'));}},30000);
  child.stderr.on('data',data=>{stderr=(stderr+data.toString()).slice(-2000);});
  const proxy={pid:child.pid,isDestroyed:()=>exited,
   destroy:()=>{if(exited)return;send({type:'stop'});const timeout=setTimeout(()=>{if(!exited)child.kill();},2000);timeout.unref();},
   webContents:{send:(_,state)=>send({type:'state',state}),executeJavaScript:()=>new Promise((done,fail)=>{const id=++sequence;const timeout=setTimeout(()=>{pending.delete(id);fail(Error('壁纸诊断超时'));},5000);pending.set(id,{done,fail,timeout});send({type:'inspect',id});})}
  };
  child.on('message',message=>{
   if(message.type==='boot')send({type:'start',config});
   if(message.type==='ready'&&!settled){clearTimeout(timer);settled=true;log(directory,'wallpaper-ready',{pid:child.pid});resolve(proxy);}
   if(message.type==='error'&&!settled){clearTimeout(timer);settled=true;child.kill();log(directory,'wallpaper-error',{error:message.error,stderr});reject(Error(message.error+' 可在“设置 → 导出诊断”查看详细原因。'));}
   if(message.type==='inspection'){const task=pending.get(message.id);if(task){clearTimeout(task.timeout);pending.delete(message.id);task.done(message.result);}}
  });
  child.on('error',e=>{clearTimeout(timer);log(directory,'wallpaper-spawn-error',{error:e.message});if(!settled){settled=true;reject(e);}});
  child.on('exit',(code,signal)=>{exited=true;clearTimeout(timer);log(directory,'wallpaper-exit',{pid:child.pid,code,signal,stderr});for(const task of pending.values()){clearTimeout(task.timeout);task.fail(Error('壁纸进程已结束'));}pending.clear();if(!settled){settled=true;reject(Error('壁纸进程启动失败（'+code+'）。请在设置中导出诊断。'+stderr));}});
 });
}
module.exports={createWallpaper};
