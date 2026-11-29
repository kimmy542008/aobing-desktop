const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const {PanelManager}=require('./panel-manager');
const report=path.join(__dirname,'panel-playback-check.json');
const manager=new PanelManager({executable:process.env.AOBING_PANEL_APP||path.join(__dirname,'node_modules','electron','dist','electron.exe'),packaged:!!process.env.AOBING_PANEL_APP,appPath:__dirname,profile:os.tmpdir()});
(async()=>{
 const devices=await manager.scan();console.log(JSON.stringify(devices,null,2));
 const source=process.argv[2]||path.join(__dirname,'assets','icon.png');
 for(const device of devices.devices.filter(d=>d.connected)){
  try{await manager.start(device.id,{path:source,rotation:device.transport==='serial'?90:0,fit:'cover',fps:10});console.log('STARTED '+device.id+' '+JSON.stringify(manager.status()));}
  catch(error){console.error(device.id+': '+error.message);}
 }
 const before=manager.status(),started=Date.now();
 await new Promise(resolve=>setTimeout(resolve,Math.min(180000,Number(process.env.AOBING_PANEL_TEST_MS)||20000)));const status=manager.status();
 const seconds=(Date.now()-started)/1000;status.benchmark=status.devices.map(d=>({id:d.id,framesPerSecond:Number(((d.frames-(before.devices.find(b=>b.id===d.id)?.frames||0))/seconds).toFixed(1))}));
 fs.writeFileSync(report,JSON.stringify(status,null,2));console.log('RESULT '+JSON.stringify(status));await manager.stopAll();
 if(status.devices.filter(d=>d.running&&d.frames>20).length!==2)process.exitCode=1;
})().catch(async error=>{console.error(error);process.exitCode=1;await manager.stopAll();});
