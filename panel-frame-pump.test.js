const test=require('node:test');const assert=require('node:assert/strict');const {FramePump}=require('./panel-frame-pump');
test('slow device receives newest pending frame with no accumulated backlog',()=>{
 const sent=[];let time=0;const pump=new FramePump({send:frame=>sent.push(frame),now:()=>time});
 pump.offer('first');for(let i=0;i<1000;i++)pump.offer(i);assert.deepEqual(sent,['first']);time=100;pump.acknowledge();assert.deepEqual(sent,['first',999]);pump.stop();pump.offer('stopped');pump.acknowledge();assert.deepEqual(sent,['first',999]);
});
test('pacing limits fast device and cancels scheduled transfer on stop',()=>{
 const sent=[];let time=0,callback,cancelled=false;const pump=new FramePump({send:frame=>sent.push(frame),maxFps:60,now:()=>time,schedule:fn=>{callback=fn;return 1;},cancel:()=>cancelled=true});
 pump.offer(1);pump.acknowledge();pump.offer(2);pump.offer(3);assert.deepEqual(sent,[1]);time=17;callback();assert.deepEqual(sent,[1,3]);pump.acknowledge();pump.offer(4);pump.stop();assert.equal(cancelled,true);callback();assert.deepEqual(sent,[1,3]);
});
