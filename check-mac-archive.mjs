import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import yauzl from 'yauzl';
import * as plist from 'plist';
import {extractFile,listPackage} from '@electron/asar';
const file=process.argv[2];if(!file)throw Error('Pass a Mac ZIP path');
const zip=await new Promise((resolve,reject)=>yauzl.open(file,{lazyEntries:true},(e,z)=>e?reject(e):resolve(z)));
const entries=new Map();const wanted=new Map();
await new Promise((resolve,reject)=>{zip.on('error',reject);zip.on('end',resolve);zip.on('entry',entry=>{
 entries.set(entry.fileName,{mode:entry.externalFileAttributes>>>16,size:entry.uncompressedSize});
 if(!entry.fileName.endsWith('/app.asar')&&!entry.fileName.endsWith('/Contents/Info.plist')&&!entry.fileName.endsWith('/darwin_x64/koffi.node')&&!entry.fileName.endsWith('首次启动.command')){zip.readEntry();return;}
 zip.openReadStream(entry,async(e,stream)=>{if(e){reject(e);return;}try{const chunks=[];for await(const chunk of stream)chunks.push(chunk);wanted.set(entry.fileName,Buffer.concat(chunks));zip.readEntry();}catch(error){reject(error);}});
});zip.readEntry();});
const prefix='敖丙桌面.app/Contents/';
assert.equal(entries.get(prefix+'MacOS/Electron').mode&0o111,0o111);
assert.equal(entries.get(prefix+'Frameworks/Electron Framework.framework/Electron Framework').mode&0xf000,0xa000);
assert.equal(entries.get('首次启动.command').mode&0o111,0o111);
const modules=prefix+'Resources/node_modules/';
const binding=wanted.get(modules+'@koromix/koffi-darwin-x64/darwin_x64/koffi.node');
assert.equal(binding.readUInt32LE(0),0xfeedfacf);
assert.equal(binding.readUInt32LE(4),0x1000007);
assert.ok(entries.has(modules+'koffi/LICENSE.txt'));
assert.ok(entries.has(modules+'koffi/index.cjs'));
const info=plist.parse(wanted.get(prefix+'Info.plist').toString());assert.equal(info.CFBundleIdentifier,'com.rios.aobing.desktop');assert.equal(info.LSMinimumSystemVersion,'13.0');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'aobing-mac-verify-'));
try{
 const archive=path.join(temp,'app.asar');fs.writeFileSync(archive,wanted.get(prefix+'Resources/app.asar'));
 const names=listPackage(archive).map(name=>name.replaceAll('\\','/').replace(/^\//,''));
 const appPackage=JSON.parse(extractFile(archive,'package.json'));assert.equal(appPackage.author,'Rios敖丙');
 assert.deepEqual(Object.keys(appPackage.dependencies),['koffi']);assert.equal(appPackage.version,info.CFBundleShortVersionString);
 for(const html of ['index.html','wallpaper.html']){
  const text=extractFile(archive,html).toString();for(const match of text.matchAll(/(?:src|href)="([^"#:]+)"/g))assert.ok(names.includes(match[1]),'Missing '+match[1]);
 }
 for(const file of ['desktop-platform.js','platform-ui.js','wallpaper-crop.css','panel-ui.css','panel-crop.css','branding.css'])assert.ok(names.includes(file),'Missing '+file);
 assert.ok(!names.some(name=>name.endsWith('.exe')||name.startsWith('node_modules/')));
 console.log(JSON.stringify({entries:entries.size,symlinks:[...entries.values()].filter(e=>(e.mode&0xf000)===0xa000).length,resources:names.length,author:appPackage.author,bundle:info.CFBundleIdentifier,minimumMacOS:info.LSMinimumSystemVersion,passed:true}));
}finally{fs.rmSync(temp,{recursive:true,force:true});}
