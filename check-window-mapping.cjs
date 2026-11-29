const {app,BrowserWindow,desktopCapturer}=require('electron');
const fs=require('fs'),path=require('path'),os=require('os');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'aobing-mapping-check-')));
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
 const source=new BrowserWindow({width:600,height:400,title:'Aobing capture fixture',webPreferences:{backgroundThrottling:false}});
 await source.loadURL('data:text/html,<body style="background:red"><script>setInterval(()=>document.body.style.background=document.body.style.background==="red"?"blue":"red",700)</script>');
 source.setTitle('Aobing capture fixture');
 await new Promise(resolve=>setTimeout(resolve,1500));
 const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0}});
 const selected=sources.find(s=>s.name==='Aobing capture fixture');
 if(!selected)throw Error('Missing test source');
 const target=new BrowserWindow({width:480,height:480,show:false,webPreferences:{offscreen:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
 target.webContents.session.setPermissionRequestHandler((contents,permission,callback)=>callback(contents===target.webContents&&permission==='display-capture'));
 await target.loadFile('panel.html');
 await target.webContents.executeJavaScript('window.startPanel('+JSON.stringify({sourceId:selected.id,width:480,height:480,fit:'contain',rotation:0})+')');
 const samples=[];
 for(let i=0;i<12;i++){
  await new Promise(resolve=>setTimeout(resolve,400));
  samples.push(await target.webContents.executeJavaScript('({pixel:Array.from(document.querySelector("canvas").getContext("2d").getImageData(240,240,1,1).data)})'));
 }
 const colors=new Set(samples.map(s=>s.pixel.slice(0,3).join(',')));
 if(colors.size<2)throw Error('Capture not advancing '+JSON.stringify(samples));
 fs.writeFileSync('mapping-check.json',JSON.stringify({passed:true,samples,hardwareTest:false},null,2));
 console.log('WINDOW CAPTURE PASSED '+JSON.stringify(samples));app.quit();
}).catch(error=>{console.error(error);process.exitCode=1;app.quit();});
setTimeout(()=>{console.error('Capture timed out');process.exit(1);},20000).unref();
