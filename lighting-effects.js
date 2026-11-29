(function(root){
 const effects={wave:'自定义波浪',ice:'冰蓝呼吸',aurora:'极光渐变',nebula:'星云流彩',sunset:'落日余晖',rainbow:'柔和彩虹',solid:'自选纯色'};
 function normalize(input={}){input=input&&typeof input==='object'?input:{};const colors=Array.isArray(input.colors)?input.colors.filter(c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)).slice(0,8):[];return {effect:effects[input.effect]?input.effect:'ice',brightness:Math.min(1,Math.max(.05,Number(input.brightness)||.5)),speed:Math.min(2,Math.max(.25,Number(input.speed)||1)),color:/^#[a-f0-9]{6}$/i.test(input.color)?input.color:'#60d8ef',colors:colors.length>=2?colors:['#32d5f5','#8658ff','#fa69bb'],direction:input.direction==='reverse'?'reverse':'forward',density:Math.min(3,Math.max(.5,Number(input.density)||1))};}
 const hex=value=>[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
 function frame(input,seconds,position=0){const c=normalize(input),time=seconds*c.speed;let color;
  if(c.effect==='solid')color=hex(c.color);
  else if(c.effect==='wave'){const sign=c.direction==='forward'?1:-1,phase=(((position*c.density-sign*time/8)%1+1)%1)*c.colors.length,index=Math.floor(phase),fraction=(1-Math.cos((phase-index)*Math.PI))/2,a=hex(c.colors[index]),b=hex(c.colors[(index+1)%c.colors.length]);color=a.map((v,i)=>v+(b[i]-v)*fraction);}
  else if(c.effect==='ice'){const level=.18+.82*(.5-.5*Math.cos(time*Math.PI/2));color=[70,195,255].map(n=>n*level);}
  else{const palette=c.effect==='aurora'?['#08d9c5','#296af7','#905cff','#08d9c5']:c.effect==='nebula'?['#4d26cf','#e63f9e','#367dea','#4d26cf']:c.effect==='sunset'?['#ff8a42','#ec4869','#884ab8','#ff8a42']:['#e85a69','#ecc96a','#6bd694','#5fbcdf','#9a79e6','#e85a69'];const phase=(time/4)%(palette.length-1),index=Math.floor(phase),fraction=(1-Math.cos((phase-index)*Math.PI))/2,a=hex(palette[index]),b=hex(palette[index+1]);color=a.map((v,i)=>v+(b[i]-v)*fraction);}
  return color.map(n=>Math.max(0,Math.min(255,Math.round(n*c.brightness))));
 }
 function frames(input,seconds,count=1){if(!Number.isInteger(count)||count<1||count>4096)throw Error('灯光区域数量不受支持');return Array.from({length:count},(_,i)=>frame(input,seconds,count===1?0:i/count));}
 const api={effects,normalize,frame,frames};if(typeof module==='object'&&module.exports)module.exports=api;else root.AobingLighting=api;
})(globalThis);
