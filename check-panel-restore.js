const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {spawnSync}=require('node:child_process');const assert=require('node:assert/strict');const store=require('./state-store');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'aobing-panel-restore-'));const file=path.join(profile,'library.json');const state=store.load(file);
state.panels={'jonsbo-serial':{path:process.argv[2],rotation:90,fit:'contain',fps:10,enabled:true},'jonsbo-usb':{path:path.join(__dirname,'assets','icon.png'),rotation:0,fit:'cover',fps:5,enabled:true}};store.save(file,state);
const executable=path.join(__dirname,'release-v0.2.2','敖丙桌面-win32-x64','敖丙桌面.exe');const env={...process.env,AOBING_TEST_PROFILE:profile};delete env.ELECTRON_RUN_AS_NODE;
for(let attempt=1;attempt<=2;attempt++){
 const result=spawnSync(executable,['--panel-restore-check'],{env,windowsHide:true,timeout:60000,encoding:'utf8'});if(result.error)throw result.error;assert.equal(result.status,0,result.stderr);
 const report=JSON.parse(fs.readFileSync(path.join(profile,'panel-restore-result.json'),'utf8'));assert.equal(report.devices.filter(d=>d.running&&d.frames>1).length,2);assert.deepEqual(store.load(file).panels,state.panels);console.log('Packaged startup '+attempt+': both panels restored and configuration retained.');
}
fs.copyFileSync(path.join(profile,'panel-restore-result.json'),path.join(__dirname,'panel-restore-check.json'));console.log('Isolated profile: '+profile);
