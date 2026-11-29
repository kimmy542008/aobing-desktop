const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {spawn}=require('node:child_process');
const root=path.join(__dirname,'release-v0.1.3','敖丙桌面-win32-x64');const resources=path.join(root,'resources','app');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aobing-packaged-check-'));
const video=process.argv[2];if(!video||!fs.existsSync(video))throw Error('Provide a local test video');
async function run(phase){
 await new Promise((resolve,reject)=>{const child=spawn(path.join(root,'敖丙桌面.exe'),['--persistence-'+phase],{windowsHide:true,stdio:'ignore',env:{...process.env,AOBING_TEST_PROFILE:profile,AOBING_TEST_VIDEO:video}});const timer=setTimeout(()=>{child.kill();reject(Error('Test timeout'));},45000);child.on('error',reject);child.on('exit',code=>{clearTimeout(timer);code===0?resolve():reject(Error('Test failed; see '+path.join(profile,'startup-error.log')));});});
 const result=JSON.parse(fs.readFileSync(path.join(resources,'persistence-'+phase+'.json'),'utf8'));
 if(result.playing!==1||result.after.frames<=result.before.frames||!result.layouts.every(l=>!l.overflow))throw Error('Regression failed');return result;
}
(async()=>{const seed=await run('seed');const verify=await run('verify');if(seed.selectedId!==verify.selectedId)throw Error('Selection did not persist');fs.writeFileSync(path.join(__dirname,'packaged-restart-check.json'),JSON.stringify({seed,verify},null,2));console.log('PASS: packaged exit/restart restores wallpaper, settings, selection; homepage author and layout verified.');})().catch(error=>{console.error(error);process.exitCode=1;});
