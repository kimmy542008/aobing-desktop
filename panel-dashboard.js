(function(root){
 const types={clock:'时钟',date:'日期',cpu:'CPU 占用',memory:'内存',temperature:'CPU 温度'};
 const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));const num=(v,d)=>Number.isFinite(Number(v))?Number(v):d;
 function normalize(input){input=input&&typeof input==='object'?input:{};const widgets=(Array.isArray(input.widgets)?input.widgets:[]).slice(0,16).filter(w=>w&&types[w.type]).map((w,i)=>{const width=clamp(num(w.width,.3),.08,1),height=clamp(num(w.height,.25),.08,1);return {id:typeof w.id==='string'?w.id.slice(0,64):'widget'+i,type:w.type,x:clamp(num(w.x,0),0,1-width),y:clamp(num(w.y,0),0,1-height),width,height,color:/^#[a-f0-9]{6}$/i.test(w.color)?w.color:'#73e2f5',fontScale:clamp(num(w.fontScale,1),.5,2),background:w.background!==false};});return {enabled:!!input.enabled,widgets};}
 function preset(name,wide){const widget=(type,x,y,width,height)=>({id:type,type,x,y,width,height,color:'#73e2f5',fontScale:1,background:true});if(name==='clock')return normalize({enabled:true,widgets:[widget('clock',.08,.2,.84,.45),widget('date',.12,.7,.76,.15)]});if(wide)return normalize({enabled:true,widgets:[widget('clock',.02,.12,.31,.58),widget('date',.04,.73,.27,.13),widget('cpu',.35,.12,.2,.75),widget('memory',.57,.12,.2,.75),widget('temperature',.79,.12,.19,.75)]});return normalize({enabled:true,widgets:[widget('clock',.06,.05,.88,.25),widget('date',.1,.32,.8,.12),widget('cpu',.06,.49,.42,.2),widget('memory',.52,.49,.42,.2),widget('temperature',.06,.74,.88,.2)]});}
 function draw(ctx,input,metrics={},rotation=0,now=new Date()){
  const config=normalize(input);if(!config.enabled)return;const canvas=ctx.canvas,quarter=rotation%180!==0,w=quarter?canvas.height:canvas.width,h=quarter?canvas.width:canvas.height;
  ctx.save();ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(rotation*Math.PI/180);ctx.translate(-w/2,-h/2);
  const stale=!metrics.timestamp||Date.now()-metrics.timestamp>15000;
  for(const item of config.widgets){const x=item.x*w,y=item.y*h,width=item.width*w,height=item.height*h,pad=Math.min(width,height)*.12;
   if(item.background){ctx.fillStyle='#061321cc';ctx.beginPath();ctx.roundRect(x,y,width,height,Math.min(height*.14,16));ctx.fill();}
   let label=types[item.type],value='',detail='',percent=null;
   if(item.type==='clock'){label='';value=now.toLocaleTimeString('zh-CN',{hour12:false});}
   else if(item.type==='date'){label='';value=now.toLocaleDateString('zh-CN',{month:'2-digit',day:'2-digit',weekday:'short'});}
   else if(item.type==='cpu'){percent=!stale&&Number.isFinite(metrics.cpu)?metrics.cpu:null;value=percent===null?'--':Math.round(percent)+'%';}
   else if(item.type==='memory'){percent=!stale&&Number.isFinite(metrics.memoryPercent)?metrics.memoryPercent:null;value=percent===null?'--':Math.round(percent)+'%';if(!stale&&Number.isFinite(metrics.memoryUsedGB)&&Number.isFinite(metrics.memoryTotalGB))detail=metrics.memoryUsedGB.toFixed(1)+' / '+metrics.memoryTotalGB.toFixed(1)+' GB';}
   else{value=!stale&&Number.isFinite(metrics.cpuTemperature)?Math.round(metrics.cpuTemperature)+' °C':'未获取';}
   const fontSize=Math.min(height*(label?.35:.52),width/(Math.max(value.length,3)*.64))*item.fontScale;
   ctx.textBaseline='top';ctx.textAlign='left';ctx.fillStyle='#a8bacb';ctx.font=Math.max(8,height*.13)+'px "Microsoft YaHei UI",sans-serif';if(label)ctx.fillText(label,x+pad,y+pad,width-2*pad);
   ctx.fillStyle=item.color;ctx.font='600 '+Math.max(9,fontSize)+'px "Segoe UI","Microsoft YaHei UI",sans-serif';ctx.fillText(value,x+pad,y+height*(label?.3:.2),width-2*pad);
   if(detail){ctx.fillStyle='#a8bacb';ctx.font=Math.max(7,height*.11)+'px "Segoe UI",sans-serif';ctx.fillText(detail,x+pad,y+height*.72,width-2*pad);}
   if(percent!==null){ctx.fillStyle='#ffffff20';ctx.fillRect(x+pad,y+height*.89,width-2*pad,height*.035);ctx.fillStyle=item.color;ctx.fillRect(x+pad,y+height*.89,(width-2*pad)*clamp(percent/100,0,1),height*.035);}
  }ctx.restore();
 }
 const api={types,normalize,preset,draw};if(typeof module==='object'&&module.exports)module.exports=api;else root.PanelDashboard=api;
})(globalThis);
