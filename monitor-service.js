const {spawn}=require('node:child_process');const path=require('node:path');
class MonitorService{
 constructor(){this.references=0;this.data={timestamp:null,cpu:null,memoryPercent:null,cpuTemperature:null};this.listeners=new Set();}
 snapshot(){return this.data;}
 subscribe(listener){this.listeners.add(listener);return ()=>this.listeners.delete(listener);}
 retain(){this.references++;if(!this.child)this.start();return this.data;}
 release(){this.references=Math.max(0,this.references-1);if(!this.references)this.stop();}
 start(){const child=spawn(require('./diagnostics').powershellPath(),['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'monitor.ps1')],{windowsHide:true,stdio:['ignore','pipe','pipe']});this.child=child;let text='';child.stdout.on('data',chunk=>{text+=chunk.toString('utf8');let end;while((end=text.indexOf('\n'))>=0){const line=text.slice(0,end);text=text.slice(end+1);try{this.data=JSON.parse(line);for(const listener of this.listeners)listener(this.data);}catch{}}});child.on('error',error=>{this.data={...this.data,error:error.message};});child.on('exit',()=>{if(this.child===child)this.child=null;});}
 stop(){if(this.child){this.child.kill();this.child=null;}}
}
let instance;module.exports={MonitorService,getMonitor:()=>instance||(instance=new MonitorService())};
