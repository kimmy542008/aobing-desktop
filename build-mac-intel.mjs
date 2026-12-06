// Rios敖丙. Preserve UNIX permissions and symlinks when building on Windows.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createPackage} from '@electron/asar';
import {downloadArtifact} from '@electron/get';
import files from './package-files.cjs';
import * as plist from 'plist';
const require=createRequire(import.meta.url),yauzl=require('yauzl'),yazl=require('yazl');
const root=path.dirname(fileURLToPath(import.meta.url));
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json')));
const version=require('electron/package.json').version;
const cached=process.env.AOBING_MAC_RUNTIME||path.resolve(root,'../敖丙视界-Mac-Intel',`electron-v${version}-darwin-x64.zip`);
const expected='7877c282e74a52f8d87949536a25735cf9982de1265b544c9cd258dd14eff4de';
let runtime;
if(version==='45.0.0'&&fs.existsSync(cached)){
 if(crypto.createHash('sha256').update(fs.readFileSync(cached)).digest('hex')!==expected)throw Error('Cached Electron checksum mismatch');
 runtime=cached;
}else runtime=await downloadArtifact({version,platform:'darwin',arch:'x64',artifactName:'electron'});
const stage=fs.mkdtempSync(path.join(os.tmpdir(),'aobing-mac-build-'));
const output=path.join(root,'installer',`敖丙桌面-Mac-Intel-${pkg.version}-测试版.zip`);
fs.mkdirSync(path.dirname(output),{recursive:true});
try{
 const source=path.join(stage,'app');fs.mkdirSync(source);
 const npm=process.env.npm_execpath;
 if(!npm)throw Error('Run npm run pack:mac:intel to build the Mac package');
 for(const name of ['package.json','package-lock.json'])fs.copyFileSync(path.join(root,name),path.join(stage,name));
 execFileSync(process.execPath,[npm,'ci','--omit=dev','--ignore-scripts','--os=darwin','--cpu=x64','--no-audit','--no-fund'],{cwd:stage,stdio:'inherit'});
 const modules=path.join(stage,'node_modules');
 const nativeModule='@koromix/koffi-darwin-x64';
 const binding=fs.readFileSync(path.join(modules,nativeModule,'darwin_x64/koffi.node'));
 if(binding.readUInt32LE(0)!==0xfeedfacf||binding.readUInt32LE(4)!==0x1000007)throw Error('Koffi binding is not Intel x64 Mach-O');
 const excluded=new Set(['node_modules','hardware','native.ps1','lighting-list.ps1','winrt-lighting.js','check-crop-ui.js','check-wallpaper-crop.js']);
 for(const name of files){if(excluded.has(name))continue;const from=path.join(root,name);if(fs.existsSync(from))fs.cpSync(from,path.join(source,name),{recursive:true});}
 const appPackage={...pkg,devDependencies:{},scripts:{}};
 fs.writeFileSync(path.join(source,'package.json'),JSON.stringify(appPackage,null,2));
 const asar=path.join(stage,'app.asar');await createPackage(source,asar);
 const zip=new yazl.ZipFile();const destination=fs.createWriteStream(output);zip.outputStream.pipe(destination);
 const completed=new Promise((resolve,reject)=>{destination.on('close',resolve);destination.on('error',reject);zip.outputStream.on('error',reject);});
 const ico=fs.readFileSync(path.join(root,'assets/icon.ico'));const png=ico.subarray(ico.readUInt32LE(18));
 if(png.readUInt32BE(16)!==256||png.readUInt32BE(20)!==256)throw Error('Expected 256px PNG icon');
 const header=Buffer.alloc(16);header.write('icns');header.writeUInt32BE(16+png.length,4);header.write('ic08',8);header.writeUInt32BE(8+png.length,12);const icon=Buffer.concat([header,png]);
 const bundle='敖丙桌面.app';let minimum,symlinks=0,architecture;
 const input=await new Promise((resolve,reject)=>yauzl.open(runtime,{lazyEntries:true},(e,z)=>e?reject(e):resolve(z)));
 await new Promise((resolve,reject)=>{
  input.on('error',reject);input.on('end',resolve);input.on('entry',entry=>{
   (async()=>{
    const original=entry.fileName;
    if(original.endsWith('/')||original.includes('/_CodeSignature/')||original.endsWith('/default_app.asar'))return;
    if(!original.startsWith('Electron.app/')&&!['LICENSE','LICENSES.chromium.html'].includes(original))return;
    const stream=await new Promise((done,fail)=>input.openReadStream(entry,(e,s)=>e?fail(e):done(s)));
    const chunks=[];for await(const chunk of stream)chunks.push(chunk);let data=Buffer.concat(chunks);
    const name=original.replace(/^Electron\.app\//,bundle+'/');
    if(original==='Electron.app/Contents/Info.plist'){
     const info=plist.parse(data.toString());minimum=info.LSMinimumSystemVersion;
     Object.assign(info,{CFBundleName:'敖丙桌面',CFBundleDisplayName:'敖丙桌面',CFBundleIdentifier:'com.rios.aobing.desktop',CFBundleShortVersionString:pkg.version,CFBundleVersion:pkg.version,NSHumanReadableCopyright:'Copyright © 2026 Rios敖丙'});
     data=Buffer.from(plist.build(info));
    }
    if(original==='Electron.app/Contents/Resources/electron.icns')data=icon;
    if(original==='Electron.app/Contents/MacOS/Electron'){
     if(data.readUInt32LE(0)!==0xfeedfacf||data.readUInt32LE(4)!==0x1000007)throw Error('Runtime is not Intel x64 Mach-O');architecture='x86_64';
    }
    const mode=entry.externalFileAttributes>>>16;if((mode&0xf000)===0xa000)symlinks++;
    zip.addBuffer(data,name,{mode:mode||0o100644,mtime:entry.getLastModDate(),compressionLevel:3});
   })().then(()=>input.readEntry(),reject);
  });input.readEntry();
 });
 zip.addFile(asar,bundle+'/Contents/Resources/app.asar',{mode:0o100644});
 // Keep the native Node binding on disk alongside app.asar for dlopen and codesign.
 for(const dependency of ['koffi',nativeModule]){
  const directory=path.join(modules,dependency);
  for(const entry of fs.readdirSync(directory,{recursive:true,withFileTypes:true})){
   if(!entry.isFile())continue;
   const file=path.join(entry.parentPath,entry.name);
   const relative=path.relative(modules,file).split(path.sep).join('/');
   zip.addFile(file,bundle+'/Contents/Resources/node_modules/'+relative,{mode:0o100644});
  }
 }
 const note=`敖丙桌面 ${pkg.version} · Intel Mac 测试版\n作者：Rios敖丙 · 微信：liao542008\n要求：Intel x86_64，macOS ${minimum} 或更新。\n\n在 Mac 上使用系统归档实用工具解压。首次运行可使用“首次启动.command”，它仅对本应用进行本机临时签名，不关闭系统安全设置；如来源受到阻止，请在“隐私与安全性”中核对并允许本应用。无 Apple Developer ID 签名或公证。建议将 .app 移入“应用程序”后运行。\n\n功能：本地视频导入、预览、桌面播放、显示器选择、裁切、收藏和配置保存。普通外接显示器按显示器设置。Mac 暂不支持乔思伯专用 USB/串口屏、Windows 动态光效与其他应用全屏自动暂停。温度监控和拖拽信息模板仍在开发，未包含在本测试版。\n\n校验范围：运行文件校验、Intel Mach-O 架构、ZIP 符号链接与权限、应用源码及单元测试。当前构建环境为 Windows，未进行 Mac 实机播放、桌面层级、多桌面与休眠恢复验证。请视为待实机验证测试版，勿作为正式稳定版分发。\n\n第三方 Electron/Chromium 许可证随包保留。赞助自愿，不阻断功能。\n`;
 zip.addBuffer(Buffer.from(note),'使用说明.txt',{mode:0o100644});
 const launch='#!/bin/bash\nset -e\nHERE="$(cd "$(dirname "$0")" && pwd)"\nAPP="$HERE/敖丙桌面.app"\necho "仅为本测试应用执行本机临时签名。"\n/usr/bin/codesign --force --deep --sign - "$APP"\n/usr/bin/codesign --verify --deep --strict "$APP"\n/usr/bin/open "$APP"\n';
 zip.addBuffer(Buffer.from(launch),'首次启动.command',{mode:0o100755});zip.end();await completed;
 fs.writeFileSync(output+'.json',JSON.stringify({archive:output,architecture,minimumMacOS:minimum,symlinks,sha256:crypto.createHash('sha256').update(fs.readFileSync(output)).digest('hex'),nativeMacTest:false,signed:false,notarized:false},null,2));
 console.log(output);console.log({architecture,minimumMacOS:minimum,symlinks,nativeMacTest:false});
}finally{fs.rmSync(stage,{recursive:true,force:true});}
