window.startPanel=async config=>{
 const canvas=document.querySelector('canvas');canvas.width=config.width;canvas.height=config.height;const ctx=canvas.getContext('2d',{alpha:false});
 const media=config.image?new Image():document.createElement('video');
 if(config.sourceId){
  media.muted=true;
  media.srcObject=await navigator.mediaDevices.getUserMedia({audio:false,video:{mandatory:{chromeMediaSource:'desktop',chromeMediaSourceId:config.sourceId,maxFrameRate:30}}});
  media.srcObject.getVideoTracks()[0].onended=()=>{window.panelCapture?.ended();document.querySelector('canvas').getContext('2d').clearRect(0,0,canvas.width,canvas.height);};
  await media.play();
 }
 else if(config.image){await new Promise((resolve,reject)=>{media.onload=resolve;media.onerror=()=>reject(Error('图片无法读取'));media.src=config.url;});}
 else{media.loop=true;media.muted=true;media.src=config.url;await media.play();}
 function draw(){
  AobingCrop.draw(ctx,media,config);
 }
 draw();
 if(!config.image){const next=()=>{draw();media.requestVideoFrameCallback(next);};media.requestVideoFrameCallback(next);}
 else if(/\.gif$/i.test(config.path||'')){const next=()=>{draw();requestAnimationFrame(next);};requestAnimationFrame(next);}
 return true;
};
