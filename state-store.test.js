const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const store=require('./state-store');
test('both panel assignments retain independent media, rotation and enabled state',()=>{
 const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'aobing-panels-')),'library.json');const state=store.load(file);
 state.panels={'jonsbo-serial':{path:'C:/strip.mp4',rotation:90,fit:'contain',fps:10,enabled:true},'jonsbo-usb':{path:'C:/square.png',rotation:0,fit:'cover',fps:5,enabled:true}};store.save(file,state);assert.deepEqual(store.load(file).panels,state.panels);
 state.panels['jonsbo-usb'].enabled=false;store.save(file,state);assert.equal(store.load(file).panels['jonsbo-usb'].enabled,false);assert.equal(store.load(file).panels['jonsbo-serial'].enabled,true);
});
test('saved wallpapers and preferences survive reload; stopping remains stopped',async()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'aobing-state-'));const file=path.join(directory,'library.json');
 const state=store.load(file);state.items=[{id:'video1',path:'C:/video.mp4',favorite:true}];state.active={'123':'video1','456':'video1'};state.settings.volume=32;state.settings.fit='contain';state.selectedId='video1';state.selectedDisplayId='123';store.save(file,state);
 const loaded=store.load(file);assert.deepEqual(loaded,state);const applied=[];const count=await store.restore(loaded,{displays:[{id:123}],apply:async value=>applied.push(value)});assert.equal(count,1);assert.deepEqual(applied,[{id:'video1',displayId:'123'}]);assert.equal(loaded.active['456'],'video1');
 loaded.active={};store.save(file,loaded);assert.deepEqual(store.load(file).active,{});
});
test('invalid configuration recovers backup and failed videos do not block other monitors',async()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'aobing-backup-'));const file=path.join(directory,'library.json');const state=store.load(file);state.active={1:'missing',2:'valid'};store.save(file,state);store.save(file,state);fs.writeFileSync(file,'{');assert.deepEqual(store.load(file),state);
 const errors=[];const count=await store.restore(state,{displays:[{id:1},{id:2}],apply:async ({id})=>{if(id==='missing')throw Error('file missing');},onError:e=>errors.push(e)});assert.equal(count,1);assert.equal(errors.length,1);assert.equal(state.active[1],'missing');
});
