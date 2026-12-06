const {app,BrowserWindow,protocol,net}=require('electron');
const path=require('node:path');const {pathToFileURL}=require('node:url');const {execFile}=require('node:child_process');const {powershellPath}=require('./diagnostics');
const {windowOptions,configureMacDesktop}=require('./desktop-platform');
let window,config,starting=false;
if(process.platform==='win32')app.disableHardwareAcceleration();
app.setPath('userData',path.join(app.getPath('temp'),'aobing-wallpaper-workers',String(process.pid)));
protocol.registerSchemesAsPrivileged([{scheme:'aobing',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
const send=message=>{if(process.connected)process.send(message);};
function attach(handle,rect){return new Promise((resolve,reject)=>execFile(powershellPath(),['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'native.ps1'),'-Mode','attach','-Handle',handle,'-X',String(rect.x),'-Y',String(rect.y),'-Width',String(rect.width),'-Height',String(rect.height)],{windowsHide:true,timeout:15000},(error,stdout,stderr)=>error?reject(Error(stderr.trim()||error.message)):resolve()));}
async function start(data){
 if(starting)return;starting=true;config=data;await app.whenReady();
 protocol.handle('aobing',request=>{const url=new URL(request.url);if(url.hostname!=='video'||decodeURIComponent(url.pathname.slice(1))!==config.item.id)return new Response('Not found',{status:404});return net.fetch(pathToFileURL(config.item.path).href,{headers:request.headers});});
 if(process.platform==='darwin')app.dock.hide();
 window=new BrowserWindow({...config.bounds,...windowOptions(),show:false,frame:false,skipTaskbar:true,focusable:false,resizable:false,backgroundColor:'#000000',webPreferences:{preload:path.join(__dirname,'wallpaper-preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
 window.setIgnoreMouseEvents(true);
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',e=>e.preventDefault());
 try{
  await window.loadFile(path.join(__dirname,'wallpaper.html'));
  await window.webContents.executeJavaScript(`window.loadWallpaper(${JSON.stringify({url:'aobing://video/'+encodeURIComponent(config.item.id),settings:config.settings,crop:config.crop})})`);
 }catch(error){throw Error('视频加载或解码失败：'+error.message);}
 let handle;
 // Keep SetParent isolated from the controller, but also notify Chromium that
 // its native surface is shown: native SWP_SHOWWINDOW alone is insufficient.
 if(process.platform==='win32'){
  const buffer=window.getNativeWindowHandle();handle=(buffer.length===8?buffer.readBigUInt64LE():BigInt(buffer.readUInt32LE())).toString();
  try{await attach(handle,config.rect);}catch(error){throw Error('桌面承载层绑定失败：'+error.message);}
 }else if(process.platform==='darwin'){
  try{configureMacDesktop(window);}catch(error){throw Error('macOS 桌面承载层绑定失败：'+error.message);}
 }
 window.showInactive();
 await window.webContents.executeJavaScript('window.waitForVideoFrame()');
 if(config.diagnostics&&process.platform==='win32'){const details=await new Promise((resolve,reject)=>execFile(powershellPath(),['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'native.ps1'),'-Mode','inspect','-Handle',handle],{windowsHide:true},(e,out)=>e?reject(e):resolve(JSON.parse(out))));require('node:fs').writeFileSync(path.join(config.diagnosticDir,'native-diagnostics.json'),JSON.stringify(details,null,2));}
 send({type:'ready',pid:process.pid});
}
process.on('message',async message=>{
 try{
  if(message.type==='start')await start(message.config);
  if(message.type==='state'&&window&&!window.isDestroyed())window.webContents.send('state',message.state);
  if(message.type==='stop')app.quit();
  if(message.type==='inspect'&&window){
   const result=await window.webContents.executeJavaScript(`({ready:document.querySelector('video').readyState,width:document.querySelector('video').videoWidth,paused:document.querySelector('video').paused,currentTime:document.querySelector('video').currentTime,frames:document.querySelector('video').getVideoPlaybackQuality().totalVideoFrames,visibility:document.visibilityState})`);
   result.electronVisible=window.isVisible();
   if(config.diagnostics){try{const image=await window.webContents.capturePage();require('node:fs').writeFileSync(path.join(config.diagnosticDir,'wallpaper-frame.png'),image.toPNG());const bitmap=image.resize({width:64,height:36}).toBitmap();let nonBlack=0;for(let i=0;i<bitmap.length;i+=4)if(bitmap[i]+bitmap[i+1]+bitmap[i+2]>60)nonBlack++;result.nonBlackPixels=nonBlack;}catch(error){result.captureError=error.message;}}
   send({type:'inspection',id:message.id,result:{...result,pid:process.pid}});
  }
 }catch(error){send({type:'error',error:error.message});app.quit();}
});
process.on('disconnect',()=>app.quit());app.on('window-all-closed',()=>app.quit());send({type:'boot'});
