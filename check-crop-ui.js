module.exports=async(main,panels,{fs,path,directory,source})=>{
 const assert=require('node:assert/strict');const run=script=>main.webContents.executeJavaScript(script);
 await panels.scan();
 await run(`document.querySelector('[data-view="panels"]').click();panelDrafts.get('jonsbo-serial').path=${JSON.stringify(source)};window.cropTestPromise=openPanelCrop(panelState.devices.find(d=>d.id==='jonsbo-serial'),panelDrafts.get('jonsbo-serial'));void 0;`);
 for(let i=0;i<100;i++){if(await run(`!!document.querySelector('.crop-save')&&!document.querySelector('.crop-save').disabled`))break;await new Promise(r=>setTimeout(r,100));}
 assert.equal(await run(`document.querySelector('.crop-save')?.disabled`),false,'preview did not load');
 const before=await run(`document.querySelector('.crop-summary').textContent`);
 // Exercise actual pointer handlers on the source canvas, then commit the result.
 await run(`(()=>{const canvas=document.querySelector('.crop-source'),r=canvas.getBoundingClientRect();canvas.setPointerCapture=()=>{};for(const [type,x,y]of [['pointerdown',.5,.5],['pointermove',.55,.55],['pointerup',.55,.55],['pointerdown',.1,.15],['pointermove',.4,.35],['pointerup',.4,.35]])canvas.dispatchEvent(new PointerEvent(type,{pointerId:1,button:0,clientX:r.left+r.width*x,clientY:r.top+r.height*y}));})()`);
 await new Promise(r=>setTimeout(r,150));const after=await run(`document.querySelector('.crop-summary').textContent`);assert.notEqual(before,after,'drag must resize source selection');
 fs.writeFileSync(path.join(directory,'crop-preview.png'),(await main.webContents.capturePage()).toPNG());
 await run(`document.querySelector('.crop-save').click()`);const crop=await run(`window.cropTestPromise`);require('./panel-crop').normalize(crop);assert.ok(crop.width<1&&crop.height<1);
 // Pixel-level check: only the selected blue half may appear, through all rotations.
 const pixels=await run(`(async()=>{const src=document.createElement('canvas');src.width=200;src.height=100;const s=src.getContext('2d');s.fillStyle='#ff0000';s.fillRect(0,0,100,100);s.fillStyle='#0000ff';s.fillRect(100,0,100,100);const image=new Image();image.src=src.toDataURL();await image.decode();const out=document.createElement('canvas');out.width=out.height=80;const ctx=out.getContext('2d');return [0,90,180,270].map(rotation=>{AobingCrop.draw(ctx,image,{rotation,fit:'cover',crop:{x:.5,y:0,width:.5,height:1}});return Array.from(ctx.getImageData(40,40,1,1).data);});})()`);
 for(const pixel of pixels)assert.deepEqual(pixel,[0,0,255,255]);
 // Cancel must not change the card's existing draft.
 await run(`window.cropCancelPromise=openPanelCrop(panelState.devices.find(d=>d.id==='jonsbo-serial'),panelDrafts.get('jonsbo-serial'));void 0;`);
 for(let i=0;i<30;i++){if(await run(`!!document.querySelector('.crop-discard')`))break;await new Promise(r=>setTimeout(r,100));}
 await run(`document.querySelector('.crop-discard').click()`);assert.equal(await run(`window.cropCancelPromise`),null);
 const report={before,after,crop,pixels,cancelPreserved:true};fs.writeFileSync(path.join(directory,'crop-ui-check.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
};
