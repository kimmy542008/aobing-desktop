// Rios敖丙 · local troubleshooting only. No automatic upload.
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const {execFile}=require('node:child_process');
function powershellPath(){return path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');}
function log(directory,event,details={}){
 try{fs.mkdirSync(directory,{recursive:true});const file=path.join(directory,'wallpaper.log');if(fs.existsSync(file)&&fs.statSync(file).size>262144){fs.copyFileSync(file,file+'.previous');fs.writeFileSync(file,'');}fs.appendFileSync(file,JSON.stringify({time:new Date().toISOString(),event,...details})+'\n','utf8');}catch{}
}
async function report({app,screen,directory,appPath,state}){
 const executable=powershellPath();let desktop;
 if(process.platform==='darwin')desktop={backend:'macOS desktop window',fullscreenPauseSupported:false};
 else if(!fs.existsSync(executable))desktop={error:'Windows PowerShell 5.1 was not found',powershellAvailable:false};
 else try{const text=await new Promise((resolve,reject)=>execFile(executable,['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(appPath,'native.ps1'),'-Mode','diagnose'],{windowsHide:true,timeout:15000,encoding:'utf8'},(error,stdout,stderr)=>error?reject(Error((stderr||error.message).slice(-4000))):resolve(stdout)));desktop=JSON.parse(text.replace(/^\uFEFF/,''));}catch(error){desktop={error:error.message,powershellAvailable:true};}
 const logs=[];for(const name of ['wallpaper.log.previous','wallpaper.log','startup-error.log'])try{logs.push({name,text:fs.readFileSync(path.join(directory,name),'utf8').slice(-65536)});}catch{}
 const selected=state?.items?.find(item=>item.id===state.selectedId);
 return {application:{name:'敖丙桌面',author:'Rios敖丙',version:app.getVersion(),packaged:app.isPackaged,electron:process.versions.electron,chromium:process.versions.chrome},environment:{platform:process.platform,architecture:process.arch,release:os.release(),windowsBuild:os.version(),cpus:os.cpus().length,memoryGB:Math.round(os.totalmem()/1073741824)},displays:screen.getAllDisplays().map(d=>({id:d.id,bounds:d.bounds,scaleFactor:d.scaleFactor,rotation:d.rotation})),desktop,selectedMedia:selected?{extension:path.extname(selected.path).toLowerCase(),exists:fs.existsSync(selected.path)}:null,assignments:Object.keys(state?.active||{}),requirements:{desktop:process.platform==='darwin'?'Intel macOS 13+, bundled Electron; Mac hardware validation pending.':'Windows 10/11 x64, normal Explorer desktop, bundled Electron and Windows PowerShell 5.1. No JONSBO/GIGABYTE driver required.',jonsbo:'Only for compatible case screens: original USB driver and installed JONSBO display SDK; .NET Framework 4.x for bridge.',lighting:'Separate from desktop playback; supported lighting controller/backend required.'},logs,privacy:'This report is saved locally and is not automatically uploaded. Review logs before sharing.'};
}
module.exports={powershellPath,log,report};
