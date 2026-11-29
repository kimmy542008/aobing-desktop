(function(root){
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
 function normalize(crop){
  if(crop==null)return null;
  if(!['x','y','width','height'].every(k=>typeof crop[k]==='number'&&Number.isFinite(crop[k])))throw Error('选择区域无效，请重新选择。');
  const {x,y,width,height}=crop;if(x<0||y<0||width<0.001||height<0.001||x+width>1.000001||y+height>1.000001)throw Error('选择区域超出素材范围，请重新选择。');
  return {x,y,width:Math.min(width,1-x),height:Math.min(height,1-y)};
 }
 function aspect(width,height,rotation,sw,sh){return (rotation%180?height/width:width/height)*sh/sw;}
 function centered(ratio){const width=Math.min(1,ratio),height=Math.min(1,1/ratio);return {x:(1-width)/2,y:(1-height)/2,width,height};}
 function move(crop,dx,dy){return {...crop,x:clamp(crop.x+dx,0,1-crop.width),y:clamp(crop.y+dy,0,1-crop.height)};}
 function resize(anchor,point,ratio){
  const sx=point.x>=anchor.x?1:-1,sy=point.y>=anchor.y?1:-1;let width=Math.max(.001,Math.abs(point.x-anchor.x)),height=Math.max(.001,Math.abs(point.y-anchor.y));
  if(ratio){width=Math.max(width,height*ratio);height=width/ratio;}
  const maxW=sx>0?1-anchor.x:anchor.x,maxH=sy>0?1-anchor.y:anchor.y;
  const scale=Math.min(1,maxW/width,maxH/height);width*=scale;height*=scale;
  return normalize({x:clamp(sx>0?anchor.x:anchor.x-width,0,1-width),y:clamp(sy>0?anchor.y:anchor.y-height,0,1-height),width,height});
 }
 function draw(ctx,media,config){
  const sw=media.videoWidth||media.naturalWidth,sh=media.videoHeight||media.naturalHeight;if(!sw||!sh)return;
  const crop=normalize(config.crop)||{x:0,y:0,width:1,height:1};const cw=sw*crop.width,ch=sh*crop.height;
  const canvas=ctx.canvas,quarter=config.rotation%180!==0,w=quarter?canvas.height:canvas.width,h=quarter?canvas.width:canvas.height;
  let width=w,height=h;if(config.fit!=='fill'){const scale=config.fit==='cover'?Math.max(w/cw,h/ch):Math.min(w/cw,h/ch);width=cw*scale;height=ch*scale;}
  ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.save();ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate((config.rotation||0)*Math.PI/180);ctx.drawImage(media,sw*crop.x,sh*crop.y,cw,ch,-width/2,-height/2,width,height);ctx.restore();
 }
 const api={normalize,aspect,centered,move,resize,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.AobingCrop=api;
})(globalThis);
