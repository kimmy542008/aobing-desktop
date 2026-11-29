const {app,BrowserWindow,protocol,net}=require('electron');
const path=require('node:path');const fs=require('node:fs');const {pathToFileURL}=require('node:url');const {spawn}=require('node:child_process');
const {FramePump}=require('./panel-frame-pump');let pump,lastStatus=0;
let window,bridge,config,interval,lastImage,ready=false,frameCount=0,ending=false,sourceReady=false;
app.disableHardwareAcceleration();app.commandLine.appendSwitch('force-device-scale-factor','1');
app.setPath('userData',path.join(app.getPath('temp'),'aobing-panel-workers',String(process.pid)));
protocol.registerSchemesAsPrivileged([{scheme:'aobing-panel',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
const send=message=>{if(process.connected)process.send(message,()=>{});};
function shutdown(){if(ending)return;ending=true;pump?.stop();clearInterval(interval);if(bridge&&!bridge.killed){bridge.stdin.end(Buffer.alloc(4));const timer=setTimeout(()=>bridge.kill(),1500);timer.unref();}app.quit();}
function fail(error){send({type:'error',error:String(error.message||error)});shutdown();}
async function begin(data){
 config=data;await app.whenReady();
 const source=config.sourceId?null:path.resolve(config.path);if(!config.sourceId&&!fs.existsSync(source))throw Error('副屏素材文件不存在，请重新选择。');
 protocol.handle('aobing-panel',request=>source&&new URL(request.url).hostname==='media'?net.fetch(pathToFileURL(source).href,{headers:request.headers}):new Response('Not found',{status:404}));
 bridge=spawn(path.join(__dirname,'hardware','Aobing.JonsboBridge.exe'),[config.transport,config.address],{windowsHide:true,cwd:config.runtimeDirectory,stdio:['pipe','pipe','pipe']});
 bridge.on('error',fail);bridge.stdin.on('error',fail);let text='';
 bridge.stdout.on('data',chunk=>{text+=chunk.toString();let end;while((end=text.indexOf('\n'))>=0){const line=text.slice(0,end).trim();text=text.slice(end+1);if(!line)continue;try{const event=JSON.parse(line);if(event.type==='ready')createRenderer(event).catch(fail);if(event.type==='error')fail(Error(event.error));if(event.type==='detached'&&!ending)fail(Error('副屏已断开，请检查 USB 连接。'));if(event.type==='frame'){pump?.acknowledge();frameCount=event.frames;if(!ready&&frameCount>0){ready=true;send({type:'ready',details:config.details,frames:frameCount});}if(Date.now()-lastStatus>=1000){lastStatus=Date.now();send({type:'status',frames:frameCount});}}}catch(error){fail(error);}}});
 bridge.on('exit',(code)=>{if(!ending)fail(Error('副屏连接已关闭（'+code+'），请检查原厂软件是否占用。'));});
}
async function createRenderer(details){
 config.details=details;const width=details.width,height=details.height;
 window=new BrowserWindow({width,height,show:false,frame:false,webPreferences:{offscreen:true,preload:path.join(__dirname,'panel-preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 if(config.sourceId){
  require('electron').ipcMain.on('panel-capture-ended',event=>{if(event.sender===window.webContents)fail(Error('映射窗口已停止提供画面，请重新选择窗口。'));});
  const sources=await require('electron').desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0}});
  if(!sources.some(source=>source.id===config.sourceId&&source.name===config.sourceName))throw Error('映射窗口已关闭，请重新选择软件窗口。');
  window.webContents.session.setPermissionRequestHandler((contents,permission,callback)=>callback(contents===window.webContents&&permission==='display-capture'));
 }
 window.webContents.setFrameRate(60);window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',e=>e.preventDefault());
 pump=new FramePump({send:image=>{
  try{const size=image.getSize();if(size.width!==width||size.height!==height)image=image.resize({width,height});
   const bytes=config.transport==='serial'?image.toJPEG(85):image.toBitmap();
   if(!bytes.length){pump.acknowledge();return;}const header=Buffer.alloc(4);header.writeUInt32LE(bytes.length);bridge.stdin.write(Buffer.concat([header,bytes]));
  }catch(error){fail(error);}
 }});
 window.webContents.on('paint',(_,dirty,image)=>{lastImage=image;if(sourceReady&&!ending)pump.offer(image);});
 await window.loadFile(path.join(__dirname,'panel.html'));
 await window.webContents.executeJavaScript(`window.startPanel(${JSON.stringify({sourceId:config.sourceId,url:'aobing-panel://media/source',width,height,path:config.path,fit:config.fit,rotation:config.rotation,crop:config.crop,image:/\.(png|jpg|jpeg|bmp|webp|gif)$/i.test(config.path)})})`);
 sourceReady=true;
 if(lastImage)pump.offer(lastImage);
 // Static images need only a keepalive, not repeated full-rate encoding.
 interval=setInterval(()=>{if(sourceReady&&lastImage&&!ending)pump.offer(lastImage);},1000);
}
process.on('message',message=>{if(message.type==='start')begin(message.config).catch(fail);if(message.type==='stop')shutdown();if(message.type==='pause'){sourceReady=!message.paused;}});
process.on('disconnect',shutdown);app.on('before-quit',()=>{ending=true;pump?.stop();clearInterval(interval);if(bridge&&!bridge.killed){bridge.stdin.end();setTimeout(()=>bridge.kill(),1000).unref();}});send({type:'boot'});
