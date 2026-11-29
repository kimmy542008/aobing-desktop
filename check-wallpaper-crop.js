// Run through an isolated controller test hook; never touches the user's profile.
module.exports=async(main,{fs,path,directory,source,importFiles,snapshot})=>{
 const assert=require('node:assert/strict'),run=script=>main.webContents.executeJavaScript(script);
 await importFiles([source]);const item=snapshot().items.find(item=>item.path===source);assert.ok(item,'fixture must be imported');
 await run(`receiveState(${JSON.stringify(snapshot())});select(state.items.find(item=>item.id===${JSON.stringify(item.id)}),{remember:false,autoplay:false});document.getElementById('wallpaperCrop').click();void 0;`);
 for(let i=0;i<100;i++){if(await run(`!!document.querySelector('.crop-save')&&!document.querySelector('.crop-save').disabled`))break;await new Promise(resolve=>setTimeout(resolve,100));}
 assert.equal(await run(`document.querySelector('.crop-save')?.disabled`),false,'desktop crop editor did not load');
 assert.equal(await run(`document.querySelector('.crop-result h3').textContent`),'桌面效果预览');
 await run(`(()=>{const canvas=document.querySelector('.crop-source'),r=canvas.getBoundingClientRect();canvas.setPointerCapture=()=>{};document.querySelector('.crop-lock').checked=false;for(const [type,x,y]of [['pointerdown',.05,.05],['pointermove',.4,.6],['pointerup',.4,.6]])canvas.dispatchEvent(new PointerEvent(type,{pointerId:1,button:0,clientX:r.left+r.width*x,clientY:r.top+r.height*y}));})()`);
 await new Promise(resolve=>setTimeout(resolve,100));fs.writeFileSync(path.join(directory,'wallpaper-crop-ui.png'),(await main.webContents.capturePage()).toPNG());
 await run(`document.querySelector('.crop-save').click()`);
 for(let i=0;i<30;i++){if(await run(`document.getElementById('wallpaperCropSummary').textContent.includes('已选择')`))break;await new Promise(resolve=>setTimeout(resolve,100));}
 const result=await run(`({crop:selectedWallpaperCrop(),display:document.getElementById('display').value,id:selected.id,summary:document.getElementById('wallpaperCropSummary').textContent})`);assert.ok(result.crop);require('./panel-crop').normalize(result.crop);assert.ok(result.crop.width<1);assert.deepEqual(snapshot().wallpaperCrops[result.display][result.id],result.crop);
 // Reset persists independently, ready for reapplication.
 await run(`document.getElementById('wallpaperCropReset').click()`);
 for(let i=0;i<30;i++){if(await run(`selectedWallpaperCrop()===null`))break;await new Promise(resolve=>setTimeout(resolve,100));}
 assert.equal(await run(`selectedWallpaperCrop()`),null);result.reset=true;fs.writeFileSync(path.join(directory,'wallpaper-crop-check.json'),JSON.stringify(result,null,2));return result;
};
