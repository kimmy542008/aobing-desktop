const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const assert=require('node:assert/strict');const diagnostics=require('./diagnostics');
(async()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'aobing-diagnostics-'));
 diagnostics.log(directory,'test-error',{error:'可读中文错误'});
 const report=await diagnostics.report({app:{getVersion:()=>require('./package.json').version,isPackaged:false},screen:{getAllDisplays:()=>[]},directory,appPath:__dirname,state:{items:[],active:{}}});
 assert.equal(report.desktop.powershellAvailable,undefined,JSON.stringify(report.desktop));assert.ok(report.desktop.process64);assert.ok(report.desktop.layout);assert.ok(report.logs[0].text.includes('可读中文错误'));
 fs.writeFileSync(path.join(__dirname,'compatibility-check.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({desktop:report.desktop,logUnicode:true,diagnosticsExport:true}));
})().catch(error=>{console.error(error);process.exitCode=1;});
