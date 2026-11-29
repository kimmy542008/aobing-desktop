const fs=require('node:fs');const path=require('node:path');
function defaults(){return {items:[],active:{},panels:{},wallpaperCrops:{},lighting:{},settings:{volume:0,fit:'cover',fullscreenPause:true,startup:false},selectedId:null,selectedDisplayId:null};}
function load(file){
 for(const candidate of [file,file+'.bak']){try{const data=JSON.parse(fs.readFileSync(candidate,'utf8'));if(!data||!Array.isArray(data.items)||typeof data.active!=='object'||data.active===null)continue;return {...defaults(),...data,settings:{...defaults().settings,...data.settings}};}catch{}}
 return defaults();
}
function save(file,state){
 fs.mkdirSync(path.dirname(file),{recursive:true});const temporary=file+'.tmp';
 fs.writeFileSync(temporary,JSON.stringify(state,null,2),'utf8');
 if(fs.existsSync(file)){try{JSON.parse(fs.readFileSync(file,'utf8'));fs.copyFileSync(file,file+'.bak');}catch{}}
 fs.renameSync(temporary,file);
}
async function restore(state,{displays,apply,onError}){
 const targets=[...displays];const available=new Set(targets.map(d=>String(d.id)));const entries=Object.entries(state.active);let restored=0;
 for(const [displayId,id] of entries){
  // Preserve disconnected monitor assignments for the next launch.
  if(!available.has(displayId))continue;
  try{await apply({id,displayId});restored++;}catch(error){onError?.({displayId,id,error:error.message});}
 }
 return restored;
}
module.exports={load,save,restore};
