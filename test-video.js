(async()=>{
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
 const ctx=canvas.getContext('2d');let frame=0;
 function paint(){ctx.fillStyle=frame%20<10?'#208bd2':'#d99620';ctx.fillRect(0,0,640,360);ctx.fillStyle='#ffffff';ctx.fillRect((frame*12)%600,40,40,40);ctx.font='30px sans-serif';ctx.fillText('AO BING FRAME '+frame,100,200);frame++;}
 paint();const stream=canvas.captureStream(20);const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'});const chunks=[];
 const result=new Promise(resolve=>{recorder.ondataavailable=e=>chunks.push(e.data);recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));};});
 recorder.start();const timer=setInterval(paint,50);await new Promise(resolve=>setTimeout(resolve,3000));clearInterval(timer);recorder.stop();return result;
})()
