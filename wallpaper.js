const video=document.querySelector('video');
const viewport=document.getElementById('wallpaperViewport');let wallpaperCrop=null,wallpaperSettings;
function layoutWallpaper(){
 if(!wallpaperSettings)return;
 if(!wallpaperCrop){Object.assign(viewport.style,{left:'0px',top:'0px',width:'100%',height:'100%'});Object.assign(video.style,{left:'0px',top:'0px',width:'100%',height:'100%',objectFit:wallpaperSettings.fit});return;}
 const sw=video.videoWidth,sh=video.videoHeight;if(!sw||!sh)return;
 const cw=sw*wallpaperCrop.width,ch=sh*wallpaperCrop.height,w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
 let sx=w/cw,sy=h/ch;if(wallpaperSettings.fit!=='fill'){const scale=wallpaperSettings.fit==='contain'?Math.min(sx,sy):Math.max(sx,sy);sx=sy=scale;}
 const width=cw*sx,height=ch*sy;
 Object.assign(viewport.style,{left:(w-width)/2+'px',top:(h-height)/2+'px',width:width+'px',height:height+'px'});
 Object.assign(video.style,{left:-sw*wallpaperCrop.x*sx+'px',top:-sh*wallpaperCrop.y*sy+'px',width:sw*sx+'px',height:sh*sy+'px',objectFit:'fill'});
}
function settings(s){wallpaperSettings=s;video.volume=s.volume/100;video.muted=s.volume===0;layoutWallpaper();}
window.loadWallpaper=async data=>{wallpaperCrop=AobingCrop.normalize(data.crop);settings(data.settings);video.src=data.url;await video.play();layoutWallpaper();return true;};
window.addEventListener('resize',layoutWallpaper);video.addEventListener('loadedmetadata',layoutWallpaper);
window.waitForVideoFrame=()=>new Promise((resolve,reject)=>{
 let callback;
 const timer=setTimeout(()=>{if(callback!==undefined)video.cancelVideoFrameCallback(callback);reject(Error('视频未能输出画面，请停止后重试或更换视频。'));},10000);
 callback=video.requestVideoFrameCallback((_,metadata)=>{clearTimeout(timer);resolve({width:metadata.width,height:metadata.height,mediaTime:metadata.mediaTime});});
});
window.desktop.onState(s=>{settings(s.settings);if(s.paused)video.pause();else video.play().catch(()=>{});});
