const path=require('node:path');const {execFile}=require('node:child_process');const effects=require('./lighting-effects');
class LightingManager{
 constructor({onChange=()=>{}}={}){this.onChange=onChange;this.current={running:false,device:null,devices:[],error:null,backend:'Windows LampArray'};this.config=effects.normalize();}
 status(){return {...this.current,config:this.config};}
 changed(){this.onChange(this.status());}
 async probe(){
  if(process.platform!=='win32')throw Error('Windows 动态光效接口不适用于 macOS。');
  const {powershellPath}=require('./diagnostics');const raw=await new Promise((resolve,reject)=>execFile(powershellPath(),['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'lighting-list.ps1')],{windowsHide:true,timeout:12000,encoding:'utf8'},(error,stdout,stderr)=>error?reject(Error('Windows 灯控检测失败：'+(stderr||error.message).trim())):resolve(stdout)));
  const data=JSON.parse(raw.replace(/^\uFEFF/,''));this.current.devices=data.devices||[];this.settings=data.settings;this.current.error=null;this.changed();return this.status();
 }
 async start(input={}){
  await this.stop();this.config={...effects.normalize(input),deviceId:input.deviceId||this.config.deviceId};
  try{
   await this.probe();if(this.settings.vendorRunning)throw Error('请先从托盘退出 GCC / RGB Fusion，避免与厂商灯效竞争。');if(!this.settings.enabled)throw Error('请在 Windows 设置 → 个性化 → 动态光效中开启“在我的设备上使用动态光效”。');
   if(!this.settings.foreground)throw Error('请开启 Windows 动态光效中的“兼容的前台应用始终控制灯光”。');
   const selected=this.current.devices.find(d=>d.id===this.config.deviceId)||this.current.devices.find(d=>/VID_048D&PID_5711/i.test(d.id))||this.current.devices[0];
   if(!selected)throw Error('没有检测到 Windows 动态光效设备，请保留设备原厂驱动并检查连接。');
   this.session=await require('./winrt-lighting').open(selected.id);this.session.requestControl();this.config.deviceId=selected.id;this.current.device={...selected,...this.session.status()};
   const count=this.current.device.lampCount;if(!Number.isInteger(count)||count<1||count>4096)throw Error('设备报告的灯光区域数量不受支持');this.current.waveMode=count>1?'spatial':'global';
   const start=performance.now();const send=()=>{const seconds=(performance.now()-start)/1000;if(this.config.effect==='wave'&&count>1)this.session.setColors(effects.frames(this.config,seconds,count));else{const rgb=effects.frame(this.config,seconds);this.session.setColor({r:rgb[0],g:rgb[1],b:rgb[2]});}};send();
   this.current.running=true;this.current.error=null;this.timer=setInterval(()=>{try{send();}catch(error){this.current.error=error.message;this.stop();}},33);this.changed();return this.status();
  }catch(error){this.current.error=error.message;await this.stop();throw error;}
 }
 async stop(){clearInterval(this.timer);this.timer=null;try{this.session?.close();}catch{}this.session=null;this.current.running=false;this.changed();return this.status();}
}
module.exports={LightingManager};
