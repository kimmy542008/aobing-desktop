const {spawnSync}=require('node:child_process');const path=require('node:path');
const compiler=path.join(process.env.WINDIR||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319','csc.exe');
for(const [source,executable]of [['JonsboBridge.cs','Aobing.JonsboBridge.exe']]){
 const result=spawnSync(compiler,['/nologo','/target:exe','/platform:x64','/optimize+','/r:System.Web.Extensions.dll','/out:'+path.join(__dirname,'hardware',executable),path.join(__dirname,'hardware',source)],{encoding:'utf8',windowsHide:true});
 if(result.error)throw result.error;if(result.stdout)console.log(result.stdout);if(result.stderr)console.error(result.stderr);if(result.status){process.exitCode=result.status;break;}
}
