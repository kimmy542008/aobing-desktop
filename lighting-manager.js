const path=require('node:path');const {spawn,execFile}=require('node:child_process');const effects=require('./lighting-effects');
class LightingManager{
 constructor({onChange=()=>{}}={}){this.onChange=onChange;this.current={running:false,device:null,error:null};this.config=effects.normalize();}
 status(){return {...this.current,config:this.config};}
 changed(){this.onChange(this.status());}
 async probe(){const output=await new Promise((resolve,reject)=>execFile(path.join(__dirname,'hardware','Aobing.LightingBridge.exe'),['probe'],{windowsHide:true,timeout:8000,encoding:'utf8'},(error,stdout)=>{let rows;try{rows=stdout.trim().split(/\r?\n/).filter(Boolean).map(s=>JSON.parse(s));}catch{return reject(Error('灯控检测失败，请导出诊断。'));}const failure=rows.find(r=>r.type==='error');if(error||failure)return reject(Error(failure?.error||error.message));resolve(rows.find(r=>r.type==='device'));}));this.current.device=output;this.current.error=null;this.changed();return this.status();}
 async start(input){if(this.child)await this.stop();this.config=effects.normalize(input);this.current.error=null;
  // Do not compete with the manufacturer's live animation loop.
  const {powershellPath}=require('./diagnostics');const busy=await new Promise((resolve,reject)=>execFile(powershellPath(),['-NoProfile','-NonInteractive','-Command',"@(Get-Process -Name GCC,RGBFusion -ErrorAction SilentlyContinue).Count"],{windowsHide:true,timeout:8000,encoding:'utf8'},(error,out)=>error?reject(error):resolve(Number(out.trim())>0)));
  if(busy)throw Error('请先从托盘退出 GCC / RGB Fusion，再应用灯效。');
  const child=spawn(path.join(__dirname,'hardware','Aobing.LightingBridge.exe'),['run'],{windowsHide:true,stdio:['pipe','pipe','pipe']});this.child=child;let buffer='',inFlight=false,ending=false,settled=false;const start=performance.now();
  return new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>fail(Error('灯控连接超时，请检查设备占用。')),10000);
   const fail=error=>{this.current.error=error.message;this.current.running=false;this.changed();if(!settled){settled=true;clearTimeout(timeout);reject(error);}if(!ending){ending=true;clearInterval(this.timer);child.stdin.end('stop\n');}};
   const send=()=>{if(inFlight||ending||!child.stdin.writable)return;inFlight=true;child.stdin.write(effects.frame(this.config,(performance.now()-start)/1000).join(',')+'\n');};
   child.stdin.on('error',fail);child.on('error',fail);child.stdout.on('data',chunk=>{buffer+=chunk;let end;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end).trim();buffer=buffer.slice(end+1);if(!line)continue;try{const event=JSON.parse(line);if(event.type==='device'){this.current.device=event;send();}if(event.type==='frame')inFlight=false;if(event.type==='ready'){this.current.running=true;this.changed();if(!settled){settled=true;clearTimeout(timeout);resolve(this.status());}}if(event.type==='error')fail(Error(event.error));}catch(error){fail(error);}}});
   child.on('exit',()=>{clearTimeout(timeout);clearInterval(this.timer);if(this.child===child)this.child=null;this.current.running=false;this.changed();if(!settled){settled=true;reject(Error('灯控进程启动失败，请导出诊断。'));}});
   this.timer=setInterval(send,33);
  });
 }
 async stop(){clearInterval(this.timer);const child=this.child;if(!child)return this.status();this.child=null;await new Promise(resolve=>{child.once('exit',resolve);if(child.stdin.writable)child.stdin.end('stop\n');const timeout=setTimeout(()=>{child.kill();resolve();},2000);timeout.unref();});this.current.running=false;this.changed();return this.status();}
}
module.exports={LightingManager};
