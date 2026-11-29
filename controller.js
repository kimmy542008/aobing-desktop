const {app,BrowserWindow,ipcMain,dialog,Tray,Menu,nativeImage,screen,powerMonitor,protocol,net} = require('electron');
const fs=require('node:fs'); const path=require('node:path');const {pathToFileURL}=require('node:url');const {spawn}=require('node:child_process');
const {createWallpaper}=require('./wallpaper-process');
const store=require('./state-store');const diagnostics=require('./diagnostics');const {LightingManager}=require('./windows-lighting-manager');let lighting;
const {PanelManager,normalize:normalizePanel}=require('./panel-manager');let panels;const panelPreviews=new Map();
let main,tray,watcher,quitting=false,manualPause=false,locked=false,full=false,wallpapers=new Map(),state;
const smoke=process.argv.includes('--smoke-test');
const persistencePhase=process.argv.includes('--persistence-seed')?'seed':process.argv.includes('--persistence-verify')?'verify':null;
const panelUiCheck=process.argv.includes('--panel-ui-check');
const panelRestoreCheck=process.argv.includes('--panel-restore-check');
const panelCropCheck=process.argv.includes('--panel-crop-check');
const wallpaperCropCheck=process.argv.includes('--wallpaper-crop-check');
const lightingCheck=process.argv.includes('--lighting-check');
const testing=lightingCheck||wallpaperCropCheck||smoke||!!persistencePhase||panelUiCheck||panelRestoreCheck||panelCropCheck;
if(process.platform==='win32'&&!process.argv.includes('--enable-gpu'))app.disableHardwareAcceleration();
const icon=path.join(__dirname,'assets/icon.png');
// Keep the same profile across development, portable and installed builds.
app.setPath('userData',path.join(app.getPath('appData'),'aobing-desktop'));
const dataFile=()=>path.join(app.getPath('userData'),'library.json');
if(smoke)app.setPath('userData',path.join(app.getPath('temp'),'aobing-smoke-controller'));
if(persistencePhase){if(!process.env.AOBING_TEST_PROFILE)throw Error('Missing isolated test profile');app.setPath('userData',process.env.AOBING_TEST_PROFILE);}
if(panelUiCheck)app.setPath('userData',path.join(app.getPath('temp'),'aobing-panel-ui-check'));
if(panelCropCheck)app.setPath('userData',path.join(app.getPath('temp'),'aobing-panel-crop-check'));
if(panelRestoreCheck){if(!process.env.AOBING_TEST_PROFILE)throw Error('Missing isolated test profile');app.setPath('userData',process.env.AOBING_TEST_PROFILE);}
if(wallpaperCropCheck)app.setPath('userData',path.join(app.getPath('temp'),'aobing-wallpaper-crop-check'));
if(lightingCheck)app.setPath('userData',path.join(app.getPath('temp'),'aobing-lighting-check'));
function save(){store.save(dataFile(),state);}
function snapshot(){return {...state,displays:screen.getAllDisplays().map((d,i)=>({id:d.id,width:d.bounds.width,height:d.bounds.height,label:`显示器 ${i+1}${d.id===screen.getPrimaryDisplay().id?' · 主屏幕':''}`})),playing:wallpapers.size>0,paused:manualPause||locked||(state.settings.fullscreenPause&&full)};}
function broadcast(){if(main&&!main.isDestroyed())main.webContents.send('state',snapshot());syncPlayback();}
function syncPlayback(){const paused=manualPause||locked||(state.settings.fullscreenPause&&full);for(const w of wallpapers.values())if(!w.isDestroyed())w.webContents.send('state',{paused,settings:state.settings});}
function show(){main.show();main.focus();}
function stop({remember=true}={}){for(const w of wallpapers.values())if(!w.isDestroyed())w.destroy();wallpapers.clear();if(remember){state.active={};save();}broadcast();}
async function apply({id,displayId}){
 const item=state.items.find(i=>i.id===id);if(!item||!fs.existsSync(item.path))throw Error('源视频不存在，请重新导入。');
 const display=screen.getAllDisplays().find(d=>String(d.id)===String(displayId));if(!display)throw Error('请选择有效的显示器。');
 const bounds=display.bounds;
 let w;
 try{
  const rect=process.platform==='win32'?screen.dipToScreenRect(null,bounds):bounds;
  w=await createWallpaper({item,bounds,rect,settings:state.settings,crop:state.wallpaperCrops?.[displayId]?.[id]||null,diagnostics:testing,diagnosticDir:testing?__dirname:undefined});
  const old=wallpapers.get(display.id);wallpapers.set(display.id,w);if(old&&!old.isDestroyed())old.destroy();
  state.active[display.id]=id;state.selectedId=id;state.selectedDisplayId=display.id;manualPause=false;save();broadcast();return snapshot();
 }catch(e){if(w)w.destroy();throw e;}
}
function mediaURL(item){return 'aobing://video/'+encodeURIComponent(item.id);}
async function importFiles(paths){let count=0;for(const p of paths){if(!['.mp4','.webm','.mov','.m4v'].includes(path.extname(p).toLowerCase()))continue;if(!fs.existsSync(p)||!fs.statSync(p).isFile())continue;if(state.items.some(i=>i.path===p))continue;state.items.unshift({id:require('node:crypto').randomUUID(),name:path.basename(p,path.extname(p)),path:p,favorite:false});count++;}save();broadcast();return {count,state:snapshot()};}
function handle(name,fn){ipcMain.handle('app:'+name,async(event,arg)=>{if(event.sender!==main.webContents)throw Error('不允许的请求');try{return {ok:true,data:await fn(arg)};}catch(e){return {ok:false,error:e.message};}});}
if(!app.requestSingleInstanceLock())app.quit();else{
 app.on('second-instance',()=>main&&show());app.on('activate',()=>main&&show());
 protocol.registerSchemesAsPrivileged([{scheme:'aobing',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
 app.whenReady().then(async()=>{
  state=store.load(dataFile());
  fs.mkdirSync(app.getPath('userData'),{recursive:true});
  panels=new PanelManager({executable:process.execPath,appPath:app.getAppPath(),packaged:app.isPackaged,profile:app.getPath('userData'),onChange:()=>{if(main&&!main.isDestroyed())main.webContents.send('panel-status',{...panels.status(),configs:state.panels});}});
  if(state.settings.startup&&!testing)app.setLoginItemSettings({openAtLogin:true,path:process.execPath,args:app.isPackaged?[]:[app.getAppPath()]});
  protocol.handle('aobing',request=>{const id=decodeURIComponent(new URL(request.url).pathname.slice(1));const item=new URL(request.url).hostname==='panel-preview'?{path:panelPreviews.get(id)}:state.items.find(i=>i.id===id);if(!item?.path||!fs.existsSync(item.path))return new Response('Not found',{status:404});return net.fetch(pathToFileURL(item.path).href,{headers:request.headers});});
  main=new BrowserWindow({width:1280,height:820,minWidth:1000,minHeight:680,title:'敖丙桌面',icon,backgroundColor:'#0b1220',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  main.webContents.setWindowOpenHandler(()=>({action:'deny'}));main.webContents.on('will-navigate',e=>e.preventDefault());
  main.on('close',e=>{if(!quitting&&!testing){e.preventDefault();main.hide();}});
  handle('state',()=>snapshot());
  handle('wallpaper-crop',({id,displayId,crop})=>{if(!state.items.some(item=>item.id===id)||!screen.getAllDisplays().some(d=>String(d.id)===String(displayId)))throw Error('请选择有效的视频和显示器');const region=require('./panel-crop').normalize(crop);state.wallpaperCrops||={};state.wallpaperCrops[displayId]||={};state.wallpaperCrops[displayId][id]=region;save();return snapshot();});
  lighting=new LightingManager({onChange:data=>{if(main&&!main.isDestroyed())main.webContents.send('lighting-status',data);}});lighting.config={...require('./lighting-effects').normalize(state.lighting),deviceId:state.lighting?.deviceId};
  handle('lighting-drgb', async () => {
   const executable = 'E:/DRGBmod/DRGB.exe';
   if (process.platform !== 'win32' || !fs.existsSync(executable)) throw Error('找不到 DRGB，请检查 E:/DRGBmod/DRGB.exe。');
   await lighting.stop();
   await new Promise((resolve, reject) => {
    const child = spawn(executable, [], {cwd:path.dirname(executable), detached:true, stdio:'ignore'});
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(); });
   });
   state.lighting = {...state.lighting, enabled:false};
   save();
  });
  handle('lighting-status',()=>lighting.status());handle('lighting-probe',()=>lighting.probe());
  handle('lighting-start',async config=>{const result=await lighting.start(config);state.lighting={...result.config,enabled:true};save();return result;});
  handle('lighting-stop',async()=>{const result=await lighting.stop();state.lighting={...lighting.config,enabled:false};save();return result;});
  handle('diagnostics-export',async()=>{const result=await dialog.showSaveDialog(main,{defaultPath:'敖丙桌面-诊断.json',filters:[{name:'诊断报告',extensions:['json']}]});if(result.canceled)return null;const report=await diagnostics.report({app,screen,directory:app.getPath('userData'),appPath:app.getAppPath(),state});report.lighting=lighting.status();fs.writeFileSync(result.filePath,JSON.stringify(report,null,2));return result.filePath;});
  handle('panel-sources',async()=>{const sources=await require('electron').desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0}});return sources.map(s=>({id:s.id,name:s.name}));});
  handle('panel-status',async()=>({...await panels.scan(),configs:state.panels}));
  handle('panel-preview',input=>{const config=normalizePanel(input);const token=require('node:crypto').randomUUID();if(panelPreviews.size>=32)panelPreviews.delete(panelPreviews.keys().next().value);panelPreviews.set(token,config.path);return {url:'aobing://panel-preview/'+token,image:/\.(png|jpg|jpeg|bmp|webp|gif)$/i.test(config.path)};});
  handle('panel-file',async()=>{const result=await dialog.showOpenDialog(main,{properties:['openFile'],filters:[{name:'图片或视频',extensions:['mp4','m4v','mov','webm','png','jpg','jpeg','bmp','webp','gif']}]});return result.canceled?null:result.filePaths[0];});
  handle('panel-start',async({id,config})=>{const saved=await panels.start(id,config);state.panels[id]={...saved,enabled:true};save();return {...panels.status(),configs:state.panels};});
  handle('panel-stop',async id=>{await panels.stop(id);if(state.panels[id])state.panels[id].enabled=false;save();return {...panels.status(),configs:state.panels};});
  handle('import',async()=>{const r=await dialog.showOpenDialog(main,{properties:['openFile','multiSelections'],filters:[{name:'视频',extensions:['mp4','webm','mov','m4v']}]});return r.canceled?{count:0,state:snapshot()}:importFiles(r.filePaths);});
  handle('drop',paths=>importFiles(paths));
  handle('apply',apply);handle('stop',()=>{stop();return snapshot();});
  handle('selection',({id,displayId})=>{if(id!==null&&!state.items.some(i=>i.id===id))throw Error('视频不存在');state.selectedId=id;state.selectedDisplayId=displayId;save();return snapshot();});
  handle('pause',()=>{manualPause=!manualPause;broadcast();return snapshot();});
  handle('favorite',id=>{const item=state.items.find(i=>i.id===id);if(item)item.favorite=!item.favorite;save();return snapshot();});
  handle('remove',id=>{for(const [displayId,activeId] of Object.entries(state.active))if(activeId===id){const w=wallpapers.get(Number(displayId));if(w)w.destroy();wallpapers.delete(Number(displayId));delete state.active[displayId];}state.items=state.items.filter(i=>i.id!==id);save();broadcast();return snapshot();});
  handle('settings',s=>{state.settings={volume:Math.max(0,Math.min(100,Number(s.volume)||0)),fit:['cover','contain','fill'].includes(s.fit)?s.fit:'cover',fullscreenPause:!!s.fullscreenPause,startup:!!s.startup};app.setLoginItemSettings({openAtLogin:state.settings.startup,path:process.execPath,args:app.isPackaged?[]:[app.getAppPath()]});save();broadcast();return snapshot();});
  handle('quit',()=>{quitting=true;app.quit();});
  let image=nativeImage.createFromPath(icon);if(image.isEmpty())image=nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
  tray=new Tray(image.resize({width:process.platform==='darwin'?18:32,height:process.platform==='darwin'?18:32}));tray.setToolTip('敖丙桌面 · 关闭窗口后仍在托盘运行');tray.setContextMenu(Menu.buildFromTemplate([{label:'打开敖丙桌面',click:show},{label:'暂停 / 继续',click:()=>{manualPause=!manualPause;broadcast();}},{label:'停止壁纸',click:stop},{type:'separator'},{label:'退出',click:()=>{quitting=true;app.quit();}}]));tray.on('double-click',show);
  await main.loadFile('index.html');
  let panelRestore;
  if(!smoke){
   const failures=[];
   await store.restore(state,{displays:screen.getAllDisplays(),apply,onError:failure=>failures.push(failure)});
   if(failures.length)main.webContents.send('restore-error','部分壁纸恢复失败，请检查源视频是否被移动，或重新应用。');
   broadcast();
   panelRestore=panels.scan().then(async()=>{if(panels.vendorRunning)return;for(const [id,config] of Object.entries(state.panels||{})){if(config.enabled){try{await panels.start(id,config);}catch(error){panels.errors[id]=error.message;}}}panels.changed();}).catch(()=>{});
  }
  if(process.platform==='win32')watcher=spawn(diagnostics.powershellPath(),['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'native.ps1'),'-Mode','watch'],{windowsHide:true});watcher?.stdout.on('data',data=>{const next=data.toString().trim().endsWith('True');if(next!==full){full=next;broadcast();}});watcher?.on('error',()=>{});
  for(const event of ['lock-screen','suspend'])powerMonitor.on(event,()=>{locked=true;broadcast();});for(const event of ['unlock-screen','resume'])powerMonitor.on(event,()=>{locked=false;broadcast();});
  screen.on('display-removed',(_,d)=>{const w=wallpapers.get(d.id);if(w)w.destroy();wallpapers.delete(d.id);broadcast();});
  if(panelRestoreCheck){await panelRestore;await new Promise(resolve=>setTimeout(resolve,4000));const result=panels.status();fs.writeFileSync(path.join(app.getPath('userData'),'panel-restore-result.json'),JSON.stringify(result,null,2));if(result.devices.filter(d=>d.running&&d.frames>1).length!==2)process.exitCode=1;await panels.stopAll();quitting=true;app.quit();return;}
  if(!testing&&state.lighting?.enabled)lighting.start(state.lighting).catch(error=>diagnostics.log(app.getPath('userData'),'lighting-start-error',{error:error.message}));
  if(lightingCheck){await main.webContents.executeJavaScript(`document.querySelector('[data-view="lighting"]').click()`);await lighting.start({effect:'aurora',brightness:.4});await new Promise(resolve=>setTimeout(resolve,4000));const report={state:lighting.status(),layout:await main.webContents.executeJavaScript(`({title:document.querySelector('h1').textContent,devices:document.querySelectorAll('#lightingDevice option').length,overflow:document.documentElement.scrollWidth>innerWidth,author:document.querySelector('.home-author').textContent})`)};fs.writeFileSync(path.join(app.getPath('userData'),'lighting-preview.png'),(await main.webContents.capturePage()).toPNG());await lighting.stop();report.stopped=!lighting.status().running;fs.writeFileSync(path.join(app.getPath('userData'),'lighting-check.json'),JSON.stringify(report,null,2));quitting=true;app.quit();return;}
  if(wallpaperCropCheck){await require('./check-wallpaper-crop')(main,{fs,path,directory:app.getPath('userData'),source:process.env.AOBING_TEST_VIDEO,importFiles,snapshot});quitting=true;app.quit();return;}
  if(panelCropCheck){await require('./check-crop-ui')(main,panels,{fs,path,directory:app.getPath('userData'),source:process.env.AOBING_TEST_VIDEO||icon});quitting=true;app.quit();return;}
  if(panelUiCheck){
   await main.webContents.executeJavaScript(`document.querySelector('[data-view="panels"]').click()`);
   await new Promise(resolve=>setTimeout(resolve,1800));
   const result=await main.webContents.executeJavaScript(`({heading:document.querySelector('h1').textContent,cards:document.querySelectorAll('.device-card').length,libraryHidden:document.getElementById('library').hidden,panelsVisible:!document.getElementById('panelsView').hidden})`);
   try{const image=await main.webContents.capturePage();fs.writeFileSync(path.join(__dirname,'panel-ui-preview.png'),image.toPNG());}catch{}
   fs.writeFileSync(path.join(__dirname,'panel-ui-check.json'),JSON.stringify(result,null,2));quitting=true;app.quit();return;
  }
  if(persistencePhase){
   if(persistencePhase==='seed'){
    if(!process.env.AOBING_TEST_VIDEO)throw Error('Missing test video');
    await importFiles([process.env.AOBING_TEST_VIDEO]);if(process.env.AOBING_TEST_CROP){state.wallpaperCrops[screen.getPrimaryDisplay().id]={[state.items[0].id]:{x:.2,y:.15,width:.5,height:.6}};}state.settings.fit='contain';state.settings.fullscreenPause=false;state.items[0].favorite=true;
    await apply({id:state.items[0].id,displayId:screen.getPrimaryDisplay().id});save();
   }
   const result={phase:persistencePhase,playing:wallpapers.size,items:state.items.length,favorite:state.items[0]?.favorite,fit:state.settings.fit,selectedId:state.selectedId,active:state.active,crops:state.wallpaperCrops};
   const w=[...wallpapers.values()][0];if(!w)throw Error('Wallpaper did not restore');
   result.before=await w.webContents.executeJavaScript('inspect');await new Promise(resolve=>setTimeout(resolve,800));result.after=await w.webContents.executeJavaScript('inspect');
   if(result.after.frames<=result.before.frames)throw Error('Restored wallpaper is not advancing');
   result.layouts=[];
   for(const width of [1000,1280]){
    main.setSize(width,820);await new Promise(resolve=>setTimeout(resolve,200));
    const metrics=await main.webContents.executeJavaScript(`(()=>{const r=document.getElementById('import').getBoundingClientRect();return {width:innerWidth,buttonLeft:r.left,buttonRight:r.right,overflow:document.documentElement.scrollWidth>innerWidth,author:document.querySelector('.home-author').textContent};})()`);
    if(metrics.buttonRight>metrics.width||metrics.buttonLeft<0||metrics.overflow)throw Error('Layout overflow at '+width);
    result.layouts.push(metrics);try{const image=await main.webContents.capturePage();fs.writeFileSync(path.join(__dirname,'layout-'+width+'.png'),image.toPNG());}catch{}
   }
   fs.writeFileSync(path.join(__dirname,'persistence-'+persistencePhase+'.json'),JSON.stringify(result,null,2));quitting=true;app.quit();return;
  }
  if(smoke){
   const result=await main.webContents.executeJavaScript(`({title:document.title,heading:document.querySelector('h1').textContent,bridge:!!window.desktop,cards:document.querySelectorAll('.card').length})`);
   try{await main.webContents.capturePage().then(img=>fs.writeFileSync(path.join(__dirname,'preview.png'),img.toPNG()));}catch(e){result.captureError=e.message;}
   try{
    const base64=process.env.AOBING_TEST_VIDEO?null:await main.webContents.executeJavaScript(fs.readFileSync(path.join(__dirname,'test-video.js'),'utf8'));
    const testPath=path.join(app.getPath('temp'),'aobing-smoke'+(base64?'.webm':'.mp4'));
    if(base64)fs.writeFileSync(testPath,Buffer.from(base64,'base64'));else fs.copyFileSync(process.env.AOBING_TEST_VIDEO,testPath);
    await importFiles([testPath]);const testItem=state.items.find(i=>i.path===testPath);
    const boundsBefore=main.getBounds();
    await apply({id:testItem.id,displayId:screen.getPrimaryDisplay().id});result.desktopAttach=true;
    const w=[...wallpapers.values()][0];result.videoBefore=await w.webContents.executeJavaScript('inspect');
    await new Promise(resolve=>setTimeout(resolve,900));result.video=await w.webContents.executeJavaScript('inspect');
    result.decodedFramesAdvance=result.video.frames>result.videoBefore.frames;
    result.videoHasColor=result.video.nonBlackPixels>100;
    if(!result.decodedFramesAdvance||!result.videoHasColor)throw Error('回归失败：视频没有持续输出彩色画面。');
    result.processIsolation=w.pid!==process.pid;result.controllerPid=process.pid;
    result.controllerBoundsUnchanged=JSON.stringify(boundsBefore)===JSON.stringify(main.getBounds());
    result.controllerInteractive=await main.webContents.executeJavaScript(`new Promise(resolve=>{document.querySelector('[data-view="favorites"]').click();requestAnimationFrame(()=>resolve(document.querySelector('h1').textContent==='我的收藏'));})`);
    try{const screenshot=await main.webContents.capturePage();fs.writeFileSync(path.join(__dirname,'after-apply.png'),screenshot.toPNG());result.afterApplyCapture=true;}catch(e){result.afterApplyCaptureError=e.message;}
    await apply({id:testItem.id,displayId:screen.getPrimaryDisplay().id});result.replaceWallpaper=true;
    stop();result.stopped=wallpapers.size===0;
    state.items=state.items.filter(i=>i.id!==testItem.id);state.active={};save();fs.unlinkSync(testPath);
   }catch(e){result.desktopError=e.message;}
   fs.writeFileSync(path.join(__dirname,'smoke-result.json'),JSON.stringify(result,null,2));quitting=true;app.quit();
  }
 }).catch(e=>{fs.mkdirSync(app.getPath('userData'),{recursive:true});fs.writeFileSync(path.join(app.getPath('userData'),'startup-error.log'),e.stack||e.message);if(!testing)dialog.showErrorBox('敖丙桌面启动失败',e.stack||e.message);else process.exitCode=1;quitting=true;app.quit();});
 app.on('before-quit',()=>{quitting=true;if(state)save();if(lighting)lighting.stop().catch(()=>{});if(panels)panels.stopAll().catch(()=>{});if(watcher)watcher.kill();for(const w of wallpapers.values())if(!w.isDestroyed())w.destroy();});
 app.on('window-all-closed',()=>{if(quitting)app.quit();});
}
