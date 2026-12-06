import {packager} from '@electron/packager';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['compile-hardware.js'],{stdio:'inherit',windowsHide:true});
process.env.ELECTRON_MIRROR ||= 'https://npmmirror.com/mirrors/electron/';
import files from './package-files.cjs';
const allowed=new Set(files);
await packager({dir:'.',name:'敖丙桌面',platform:'win32',arch:'x64',out:'release-v0.3.2',overwrite:true,asar:false,icon:'assets/icon.ico',appCopyright:'Copyright © 2026 Rios敖丙',win32metadata:{CompanyName:'Rios敖丙',FileDescription:'敖丙桌面 · 视频动态壁纸与乔思伯副屏',ProductName:'敖丙桌面'},ignore:relative=>{const root=relative.replace(/^[/\\]+/,'').split(/[/\\]/)[0];if(root==='node_modules'){const parts=relative.replace(/^[/\\]+/,'').split(/[/\\]/);return parts.length>1&&!['koffi','@koromix'].includes(parts[1]);}if(root==='hardware'){const parts=relative.replace(/^[/\\\\]+/,'').split(/[/\\\\]/);return parts.length>1&&!['JonsboBridge.cs','Aobing.JonsboBridge.exe',].includes(parts[1]);}return !!root&&!allowed.has(root);}});
