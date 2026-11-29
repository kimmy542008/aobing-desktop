const test=require('node:test');const assert=require('node:assert/strict');const crop=require('./panel-crop');const {normalize}=require('./panel-manager');const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const store=require('./state-store');
test('region validation rejects blank, nonfinite and out-of-source selections',()=>{
 for(const value of [{x:-.1,y:0,width:.5,height:.5},{x:.8,y:0,width:.5,height:1},{x:0,y:0,width:0,height:1},{x:NaN,y:0,width:1,height:1}])assert.throws(()=>crop.normalize(value));assert.equal(crop.normalize(undefined),null);
});
test('native ratio accounts for rotation and source aspect',()=>{
 for(const rotation of [0,90,180,270]){const r=crop.aspect(462,1920,rotation,1920,1080),rect=crop.centered(r);assert.ok(Math.abs(rect.width*1920/(rect.height*1080)-(rotation%180?1920/462:462/1920))<1e-10);assert.deepEqual(crop.normalize(rect),rect);}
});
test('moving and resizing keep the locked region within source bounds',()=>{
 for(const ratio of [.1,.5,1,4,10])for(const anchor of [{x:.2,y:.3},{x:.8,y:.9}])for(const point of [{x:0,y:0},{x:1,y:1},{x:.5,y:.6}]){const r=crop.resize(anchor,point,ratio);assert.ok(Math.abs(r.width/r.height-ratio)<1e-8);const moved=crop.move(r,5,-5);assert.doesNotThrow(()=>crop.normalize(moved));assert.ok(moved.x>=0&&moved.y>=0&&moved.x+moved.width<=1.000001&&moved.y+moved.height<=1.000001);}
});
test('independent crop and reset survive restart',()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'aobing-crop-')),media=path.join(directory,'test.png'),file=path.join(directory,'library.json');fs.writeFileSync(media,'fixture');const state=store.load(file);
 state.panels={strip:{...normalize({path:media,rotation:90,crop:{x:.25,y:.2,width:.5,height:.3}}),enabled:true},square:{...normalize({path:media,crop:{x:0,y:0,width:.5,height:.5}}),enabled:true}};store.save(file,state);assert.deepEqual(store.load(file).panels,state.panels);
 state.panels.strip.crop=null;store.save(file,state);assert.equal(store.load(file).panels.strip.crop,null);assert.equal(store.load(file).panels.square.crop.width,.5);
});
