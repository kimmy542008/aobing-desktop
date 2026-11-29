// Keep one transfer in flight and one newest frame; never queue old video frames.
class FramePump {
 constructor({send,maxFps=60,now=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout}){Object.assign(this,{send,now,schedule,cancel});this.spacing=1000/maxFps;this.last=-Infinity;this.pending=null;this.busy=false;this.stopped=false;this.timer=null;}
 offer(frame){if(this.stopped)return;this.pending=frame;this.flush();}
 flush(){
  if(this.stopped||this.busy||!this.pending||this.timer!==null)return;
  const delay=this.spacing-(this.now()-this.last);
  if(delay>0.5){this.timer=this.schedule(()=>{this.timer=null;this.flush();},Math.ceil(delay));return;}
  const frame=this.pending;this.pending=null;this.busy=true;this.last=this.now();this.send(frame);
 }
 acknowledge(){this.busy=false;this.flush();}
 stop(){this.stopped=true;this.pending=null;if(this.timer!==null)this.cancel(this.timer);this.timer=null;}
}
module.exports={FramePump};
