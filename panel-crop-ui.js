window.openPanelCrop=async(device,draft)=>{
 if(!draft.path){toast('请先选择图片或视频。');return null;}
 const info=await call('panel-preview',{path:draft.path});
 const dialog=document.createElement('dialog');dialog.className='crop-dialog';
 dialog.innerHTML='<div class="crop-heading"><div><h2>选择显示区域</h2><p>拖动选框移动位置，拖动四角调整大小；框外内容不会显示。</p></div><button class="crop-cancel" aria-label="关闭">×</button></div><div class="crop-workspace"><div><canvas class="crop-source" width="800" height="430" aria-label="素材区域选择"></canvas><p class="crop-summary"></p></div><div class="crop-result"><h3>副屏效果预览</h3><canvas class="crop-output"></canvas><p>方向和适配方式与当前副屏设置一致</p></div></div><div class="crop-tools"><label><input class="crop-lock" type="checkbox" checked> 锁定副屏比例</label><button class="crop-match">按副屏比例</button><button class="crop-full">完整画面</button><button class="crop-center">选框居中</button></div><p class="crop-error" role="status">正在加载素材…</p><div class="crop-footer"><button class="crop-discard">取消</button><button class="primary crop-save" disabled>使用此区域</button></div>';
 document.body.append(dialog);dialog.showModal();
 if(device.kind==='wallpaper'){
  dialog.querySelector('.crop-result h3').textContent='桌面效果预览';
  dialog.querySelector('.crop-result p').textContent='比例和适配方式与目标显示器一致';
  const lockLabel=dialog.querySelector('.crop-lock').parentElement;lockLabel.lastChild.textContent=' 锁定显示器比例';
  dialog.querySelector('.crop-match').textContent='按显示器比例';
 }
 const source=dialog.querySelector('.crop-source'),ctx=source.getContext('2d'),output=dialog.querySelector('.crop-output'),preview=output.getContext('2d');
 const media=info.image?new Image():document.createElement('video');let crop,sw,sh,box,ratio,drag,closed=false,loaded=false,raf;
 const native=device.details||{width:device.transport==='serial'?462:480,height:device.transport==='serial'?1920:480};
 const scale=Math.min(280/native.width,250/native.height);output.width=Math.round(native.width*scale);output.height=Math.round(native.height*scale);
 const lock=dialog.querySelector('.crop-lock'),save=dialog.querySelector('.crop-save'),error=dialog.querySelector('.crop-error');
 const result=new Promise(resolve=>{
  function finish(value){if(closed)return;closed=true;cancelAnimationFrame(raf);if(!info.image){media.pause();media.removeAttribute('src');media.load();}dialog.close();dialog.remove();resolve(value);}
  dialog.querySelector('.crop-cancel').onclick=dialog.querySelector('.crop-discard').onclick=()=>finish(null);
  dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null);});save.onclick=()=>finish(AobingCrop.normalize(crop));
 });
 function redraw(){
  if(closed||!loaded)return;
  ctx.fillStyle='#07121f';ctx.fillRect(0,0,source.width,source.height);ctx.drawImage(media,box.x,box.y,box.width,box.height);
  const x=box.x+crop.x*box.width,y=box.y+crop.y*box.height,w=crop.width*box.width,h=crop.height*box.height;
  ctx.fillStyle='#0009';ctx.beginPath();ctx.rect(box.x,box.y,box.width,box.height);ctx.rect(x,y,w,h);ctx.fill('evenodd');ctx.strokeStyle='#6ee8ff';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
  ctx.fillStyle='#d7fbff';for(const px of [x,x+w])for(const py of [y,y+h])ctx.fillRect(px-5,py-5,10,10);
  AobingCrop.draw(preview,media,{...draft,crop});dialog.querySelector('.crop-summary').textContent=`选中 ${Math.round(sw*crop.width)} × ${Math.round(sh*crop.height)} 像素 · 原素材 ${sw} × ${sh}`;
 }
 function point(event){const r=source.getBoundingClientRect();return {x:Math.max(0,Math.min(1,((event.clientX-r.left)*source.width/r.width-box.x)/box.width)),y:Math.max(0,Math.min(1,((event.clientY-r.top)*source.height/r.height-box.y)/box.height))};}
 source.onpointerdown=event=>{
  if(!loaded||event.button!==0)return;const p=point(event),r=source.getBoundingClientRect(),threshold=14*source.width/r.width;
  for(const x of [crop.x,crop.x+crop.width])for(const y of [crop.y,crop.y+crop.height])if(Math.abs(p.x-x)*box.width<threshold&&Math.abs(p.y-y)*box.height<threshold){drag={kind:'resize',anchor:{x:x===crop.x?crop.x+crop.width:crop.x,y:y===crop.y?crop.y+crop.height:crop.y}};}
  if(!drag)drag=p.x>=crop.x&&p.x<=crop.x+crop.width&&p.y>=crop.y&&p.y<=crop.y+crop.height?{kind:'move',start:p,crop:{...crop}}:{kind:'resize',anchor:p};
  source.setPointerCapture(event.pointerId);event.preventDefault();
 };
 source.onpointermove=event=>{if(!drag)return;const p=point(event);try{crop=drag.kind==='move'?AobingCrop.move(drag.crop,p.x-drag.start.x,p.y-drag.start.y):AobingCrop.resize(drag.anchor,p,lock.checked?ratio:null);redraw();}catch{}};
 source.onpointerup=source.onpointercancel=()=>drag=null;
 dialog.querySelector('.crop-match').onclick=()=>{if(loaded){crop=AobingCrop.centered(ratio);lock.checked=true;redraw();}};
 lock.onchange=()=>{if(lock.checked&&loaded){crop=AobingCrop.centered(ratio);redraw();}};
 dialog.querySelector('.crop-full').onclick=()=>{if(loaded){crop={x:0,y:0,width:1,height:1};lock.checked=false;redraw();}};
 dialog.querySelector('.crop-center').onclick=()=>{if(loaded){crop={...crop,x:(1-crop.width)/2,y:(1-crop.height)/2};redraw();}};
 const ready=()=>{
  if(closed)return;sw=media.videoWidth||media.naturalWidth;sh=media.videoHeight||media.naturalHeight;
  ratio=AobingCrop.aspect(native.width,native.height,Number(draft.rotation)||0,sw,sh);crop=AobingCrop.normalize(draft.crop)||AobingCrop.centered(ratio);
  lock.checked=Math.abs(crop.width/crop.height-ratio)<.001;
  const scale=Math.min((source.width-24)/sw,(source.height-24)/sh);box={width:sw*scale,height:sh*scale};box.x=(source.width-box.width)/2;box.y=(source.height-box.height)/2;
  loaded=true;save.disabled=false;error.textContent=device.kind==='wallpaper'?'确认选区后，点击“应用到桌面”生效。':'确认选区后，点击副屏卡片的“应用到此副屏”生效。';redraw();
  if(!info.image||/\.gif$/i.test(draft.path)){const tick=()=>{if(closed)return;redraw();raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);}
 };
 media.onerror=()=>{if(!closed)error.textContent='素材无法预览，请检查文件或更换视频格式。';};
 if(info.image){media.onload=ready;media.src=info.url;}
 else{media.muted=true;media.loop=true;media.onloadeddata=ready;media.src=info.url;media.play().catch(()=>{if(!closed)error.textContent='视频无法播放，请更换素材。';});}
 return result;
};
