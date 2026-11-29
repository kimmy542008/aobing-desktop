// Rios敖丙. Windows LampArray COM ABI in the Electron main process.
// Signatures: microsoft/windows-rs Windows/Devices/Lights/mod.rs (MIT/Apache-2.0).
// Only the Windows lighting API is used. No raw HID, firmware or driver writes.
const koffi=require('koffi');
const combase=koffi.load('combase.dll');
const RoInitialize=combase.func('int32_t __stdcall RoInitialize(uint32_t type)');
const RoUninitialize=combase.func('void __stdcall RoUninitialize()');
const WindowsCreateString=combase.func('int32_t __stdcall WindowsCreateString(void *text, uint32_t length, void *result)');
const WindowsDeleteString=combase.func('int32_t __stdcall WindowsDeleteString(void *text)');
const WindowsGetStringRawBuffer=combase.func('void * __stdcall WindowsGetStringRawBuffer(void *text, void *length)');
const RoGetActivationFactory=combase.func('int32_t __stdcall RoGetActivationFactory(void *name, void *iid, void *result)');
const IIDS={statics:'7bb8c98d-5fc1-452d-bb1f-4ad410d398ff',lamp:'7ace9787-c8a0-4e95-a1e0-d58676538649',lamp2:'050c181f-60a8-4711-a1af-1b1b4c658ea2',asyncInfo:'00000036-0000-0000-c000-000000000046'};
const Color=koffi.struct({A:'uint8_t',R:'uint8_t',G:'uint8_t',B:'uint8_t'});
const prototypes=new Map();
function guid(value){const h=value.replace(/-/g,'');const b=Buffer.alloc(16);b.writeUInt32LE(parseInt(h.slice(0,8),16),0);b.writeUInt16LE(parseInt(h.slice(8,12),16),4);b.writeUInt16LE(parseInt(h.slice(12,16),16),6);Buffer.from(h.slice(16),'hex').copy(b,8);return b;}
function checked(code,stage){if(code<0){const error=Error(stage+' failed: 0x'+(code>>>0).toString(16).padStart(8,'0'));error.hresult=code>>>0;throw error;}return code;}
function pointer(buffer){return buffer.readBigUInt64LE();}
function invoke(object,index,result,args,...values){
 if(!object)throw Error('Lighting COM object is closed');
 const key=result+'|'+args.map(a=>typeof a==='string'?a:koffi.sizeof(a)).join(',');let prototype=prototypes.get(key);
 if(!prototype){prototype=koffi.proto('__stdcall',result,['void *',...args]);prototypes.set(key,prototype);}
 const vtable=koffi.decode(object,'void *'),fn=koffi.decode(vtable,index*8,'void *');return koffi.call(fn,prototype,object,...values);
}
function release(object){if(object)invoke(object,2,'uint32_t',[]);}
function query(object,iid){const output=Buffer.alloc(8);checked(invoke(object,0,'int32_t',['void *','void *'],guid(iid),output),'QueryInterface '+iid);return pointer(output);}
function hstring(text){const output=Buffer.alloc(8);checked(WindowsCreateString(Buffer.from(text,'utf16le'),text.length,output),'WindowsCreateString');return pointer(output);}
function stringValue(value){const length=Buffer.alloc(4),raw=WindowsGetStringRawBuffer(value,length),count=length.readUInt32LE();if(!raw||!count)return '';if(count>32768)throw Error('Unexpected Windows device string size');return String.fromCharCode(...koffi.decode(raw,koffi.array('uint16_t',count)));}
function getString(object,index){const output=Buffer.alloc(8);checked(invoke(object,index,'int32_t',['void *'],output),'Lighting string');const value=pointer(output);try{return stringValue(value);}finally{if(value)WindowsDeleteString(value);}}
function getNumber(object,index,type){const output=Buffer.alloc(8);checked(invoke(object,index,'int32_t',['void *'],output),'Lighting property '+index);return type==='bool'?!!output[0]:type==='uint16'?output.readUInt16LE():type==='double'?output.readDoubleLE():type==='int64'?Number(output.readBigInt64LE()):output.readInt32LE();}
function factory(){const name=hstring('Windows.Devices.Lights.LampArray'),output=Buffer.alloc(8);try{checked(RoGetActivationFactory(name,guid(IIDS.statics),output),'Windows LampArray activation');return pointer(output);}finally{WindowsDeleteString(name);}}
function initialize(){const rc=RoInitialize(0);if(rc!==-2147417850)checked(rc,'RoInitialize');return rc>=0;}
function selector(){const uninitialize=initialize();let statics;try{statics=factory();return getString(statics,6);}finally{release(statics);if(uninitialize)RoUninitialize();}}
async function open(deviceId,{timeoutMs=8000}={}){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('Windows x64 is required for this lighting adapter');
 if(typeof deviceId!=='string'||!deviceId.startsWith('\\\\?\\'))throw Error('A Windows LampArray device ID is required');
 const uninitialize=initialize();let statics,operation,info,lamp,lamp2,name,owned=false;
 try{
  statics=factory();name=hstring(deviceId);const output=Buffer.alloc(8);checked(invoke(statics,7,'int32_t',['void *','void *'],name,output),'LampArray.FromIdAsync');operation=pointer(output);if(!operation)throw Error('Windows returned no lighting operation');info=query(operation,IIDS.asyncInfo);
  const started=Date.now();let status;
  while((status=getNumber(info,7,'int32'))===0){if(Date.now()-started>timeoutMs){invoke(info,9,'int32_t',[]);throw Error('Windows lighting access timed out');}await new Promise(resolve=>setTimeout(resolve,20));}
  if(status!==1){const hr=getNumber(info,8,'int32');checked(hr,'LampArray.FromIdAsync');throw Error('Windows lighting request canceled');}
  const result=Buffer.alloc(8);checked(invoke(operation,8,'int32_t',['void *'],result),'LampArray.GetResults');lamp=pointer(result);if(!lamp)throw Error('This device did not expose a Windows LampArray');
  try{lamp2=query(lamp,IIDS.lamp2);}catch(error){if(error.hresult!==0x80004002)throw error;}
  let closed=false;
  const session={
   status(){if(closed)throw Error('Lighting session is closed');return {id:getString(lamp,6),vendorId:getNumber(lamp,7,'uint16'),productId:getNumber(lamp,8,'uint16'),lampCount:getNumber(lamp,11,'int32'),minUpdateIntervalTicks:getNumber(lamp,12,'int64'),enabled:getNumber(lamp,14,'bool'),brightness:getNumber(lamp,16,'double'),connected:getNumber(lamp,18,'bool'),available:lamp2?getNumber(lamp2,6,'bool'):null};},
   requestControl(){if(closed)throw Error('Lighting session is closed');checked(invoke(lamp,15,'int32_t',['uint8_t'],1),'LampArray.IsEnabled');},
   setColor({r,g,b}){if(closed)throw Error('Lighting session is closed');for(const v of [r,g,b])if(!Number.isInteger(v)||v<0||v>255)throw Error('Invalid RGB value');checked(invoke(lamp,23,'int32_t',[Color],{A:255,R:r,G:g,B:b}),'LampArray.SetColor');},
   setColors(colors){if(closed)throw Error('Lighting session is closed');const count=getNumber(lamp,11,'int32');if(!Array.isArray(colors)||colors.length!==count||count<1||count>4096)throw Error('灯光颜色数量与设备区域不匹配');const values=Buffer.alloc(count*4),indices=Buffer.alloc(count*4);colors.forEach((rgb,i)=>{if(!Array.isArray(rgb)||rgb.length!==3||!rgb.every(v=>Number.isInteger(v)&&v>=0&&v<=255))throw Error('Invalid RGB value');values[i*4]=255;values[i*4+1]=rgb[0];values[i*4+2]=rgb[1];values[i*4+3]=rgb[2];indices.writeInt32LE(i,i*4);});checked(invoke(lamp,26,'int32_t',['uint32_t','void *','uint32_t','void *'],count,values,count,indices),'LampArray.SetColorsForIndices');},
   close(){if(closed)return;closed=true;release(lamp2);release(lamp);lamp2=null;lamp=null;if(uninitialize)RoUninitialize();}
  };
  owned=true;return session;
 }finally{if(name)WindowsDeleteString(name);release(info);release(operation);release(statics);if(!owned){release(lamp2);release(lamp);if(uninitialize)RoUninitialize();}}
}
module.exports={selector,open};
