// Author: Rios敖丙. Own interop declarations derived from installed SDK metadata.
// No vendor binary or vendor application implementation is redistributed.
using System;
using System.IO;
using System.IO.Ports;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
class JonsboBridge {
 static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
 static readonly object OutputLock=new object();
 static SerialPort Port;static bool Started;static int Width,Height;static uint Device;
 static readonly ManualResetEvent Attached=new ManualResetEvent(false);
 static Exception AttachError;static AttachCallback AttachRoot;static DetachCallback DetachRoot;
 static string SdkIdentity="";static int[][] SdkModes;
 static StopFn Stop;static SendFn Send;static ParamFn SetParam;static ReadSnFn ReadSn;
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int StartFn(int logging,IntPtr edid);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int StopFn();
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate void RegisterFn(IntPtr attach,IntPtr detach);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate void AttachCallback(uint id,IntPtr modes,int count);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate void DetachCallback(uint id);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int ParamFn(uint id,IntPtr resolution);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int SendFn(uint id,IntPtr picture,[MarshalAs(UnmanagedType.Bool)] bool compress);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int ReadSnFn(uint id,IntPtr buffer);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr LoadLibraryEx(string file,IntPtr reserved,uint flags);
 [DllImport("kernel32.dll",CharSet=CharSet.Ansi)] static extern IntPtr GetProcAddress(IntPtr library,string name);
 static void Emit(object value){lock(OutputLock){Console.WriteLine(Json.Serialize(value));Console.Out.Flush();}}
 static T Function<T>(IntPtr library,string name){IntPtr p=GetProcAddress(library,name);if(p==IntPtr.Zero)throw new Exception("SDK function missing: "+name);return (T)(object)Marshal.GetDelegateForFunctionPointer(p,typeof(T));}
 static void OpenSerial(string name){
  if(!Regex.IsMatch(name,@"^COM\d+$",RegexOptions.IgnoreCase))throw new Exception("Invalid serial port");
  Port=new SerialPort(name,9600,Parity.None,8,StopBits.One);Port.ReadTimeout=1800;Port.WriteTimeout=4000;Port.DtrEnable=true;Port.RtsEnable=true;Port.Open();Port.DiscardInBuffer();
  byte[] query={0xf0,0xa5,0x5a,0x0f};string identity="";
  for(int attempt=0;attempt<2;attempt++){
   Port.Write(query,0,query.Length);try{int first=Port.ReadByte();var bytes=new MemoryStream();bytes.WriteByte((byte)first);Thread.Sleep(180);while(Port.BytesToRead>0&&bytes.Length<128){int next=Port.ReadByte();bytes.WriteByte((byte)next);}identity=Encoding.ASCII.GetString(bytes.ToArray()).Trim('\0','\r','\n',' ');break;}catch(TimeoutException){Thread.Sleep(250);}
  }
  var match=Regex.Match(identity,@"^(VMAX[A-Za-z0-9]{3})(\d{4})\*(\d{4})(S[A-Za-z0-9]+)");
  if(!match.Success)throw new Exception("Screen identity not recognized; no video was sent.");
  Width=int.Parse(match.Groups[2].Value);Height=int.Parse(match.Groups[3].Value);ValidateSize();
  Emit(new {type="ready",transport="serial",width=Width,height=Height,model=match.Groups[1].Value,identity=identity});
 }
 static void ValidateSize(){if(Width<16||Height<16||Width>4096||Height>4096||(long)Width*Height>8388608)throw new Exception("Invalid panel dimensions");}
 static void OpenSdk(string filename){
  if(!Path.IsPathRooted(filename)||!File.Exists(filename))throw new Exception("Installed JONSBO display SDK not found");
  IntPtr library=LoadLibraryEx(filename,IntPtr.Zero,8);if(library==IntPtr.Zero)throw new Exception("Cannot load installed display SDK, Windows error "+Marshal.GetLastWin32Error());
  var start=Function<StartFn>(library,"Wrraper_MSDisplayStart");Stop=Function<StopFn>(library,"Wrraper_MSDisplayStop");var register=Function<RegisterFn>(library,"Wrraper_MSDisplayRegisterCallback");SetParam=Function<ParamFn>(library,"Wrraper_MSDisplaySetVideoParam");Send=Function<SendFn>(library,"Wrraper_MSDisplaySendPicture");ReadSn=Function<ReadSnFn>(library,"Wrraper_MSDisplayReadSN");
  AttachRoot=delegate(uint id,IntPtr modes,int count){try{
   if(Attached.WaitOne(0))return;if(count<1||count>128||modes==IntPtr.Zero)throw new Exception("SDK did not report display modes");
   Device=id;int best=-1;long area=long.MaxValue;
   // Prefer the panel's named native size when provided by its serial identity.
   IntPtr sn=Marshal.AllocHGlobal(64);string identity="";try{for(int i=0;i<64;i++)Marshal.WriteByte(sn,i,0);int length=ReadSn(id,sn);if(length>0&&length<=32){byte[] bytes=new byte[length];Marshal.Copy(sn,bytes,0,length);identity=Encoding.ASCII.GetString(bytes).Trim('\0');}}finally{Marshal.FreeHGlobal(sn);}
   SdkIdentity=identity;SdkModes=new int[count][];for(int m=0;m<count;m++)SdkModes[m]=new[]{Marshal.ReadInt32(modes,m*12),Marshal.ReadInt32(modes,m*12+4),Marshal.ReadInt32(modes,m*12+8)};
   var native=Regex.Match(identity,@"VMAX[A-Za-z0-9]{3}(\d{4})[_*](\d{4})");int nativeW=native.Success?int.Parse(native.Groups[1].Value):0;int nativeH=native.Success?int.Parse(native.Groups[2].Value):0;
   for(int i=0;i<count;i++){int w=Marshal.ReadInt32(modes,i*12),h=Marshal.ReadInt32(modes,i*12+4);if(w<16||h<16||w>4096||h>4096)continue;if(w==nativeW&&h==nativeH){best=i;break;}long a=(long)w*h;if(a<area){area=a;best=i;}}
   if(nativeW==480&&nativeH==480){Width=480;Height=480;}
   else{if(best<0)throw new Exception("No usable panel mode");Width=Marshal.ReadInt32(modes,best*12);Height=Marshal.ReadInt32(modes,best*12+4);if(nativeW>0&&(Width!=nativeW||Height!=nativeH))throw new Exception("Native panel mode is not supported by this adapter");}ValidateSize();
  }catch(Exception ex){AttachError=ex;}finally{Attached.Set();}};
  DetachRoot=delegate(uint id){if(id==Device)Emit(new {type="detached"});};
  register(Marshal.GetFunctionPointerForDelegate(AttachRoot),Marshal.GetFunctionPointerForDelegate(DetachRoot));
  IntPtr edid=Marshal.AllocHGlobal(1024);try{
   Marshal.Copy(new byte[1024],0,edid,1024);
   // Application-supplied timing catalogue. VIC 143 is the OEM 480x480 mode.
   // Firmware supplies the actual panel timing selected by this VIC.
   Marshal.WriteInt32(edid,0,1);Marshal.WriteInt32(edid,132,1);
   int[] timing={143,0,480,480,480,480,13824,6000,0,0,0,0};for(int i=0;i<timing.Length;i++)Marshal.WriteInt32(edid,136+i*4,timing[i]);
   int rc=start(0,edid);if(rc!=0)throw new Exception("SDK start failed: "+rc);Started=true;
  }finally{Marshal.FreeHGlobal(edid);}
  if(!Attached.WaitOne(9000))throw new Exception("No USB screen attached; close JONSBO-AIO and retry");if(AttachError!=null)throw AttachError;
  IntPtr resolution=Marshal.AllocHGlobal(12);try{Marshal.WriteInt32(resolution,0,Width);Marshal.WriteInt32(resolution,4,Height);Marshal.WriteInt32(resolution,8,60);int rc=SetParam(Device,resolution);if(rc!=0)throw new Exception("Screen video mode failed: "+rc);}finally{Marshal.FreeHGlobal(resolution);}
  Thread.Sleep(200);Emit(new {type="ready",transport="sdk",width=Width,height=Height,device=Device,identity=SdkIdentity,modes=SdkModes});
 }
 static int WriteFrame(byte[] bytes,bool serial){
  if(serial){if(bytes.Length<4||bytes.Length>2097152||bytes[0]!=0xff||bytes[1]!=0xd8||bytes[bytes.Length-2]!=0xff||bytes[bytes.Length-1]!=0xd9)throw new Exception("Invalid JPEG frame");Port.Write(bytes,0,bytes.Length);return 0;}
  if(bytes.Length!=checked(Width*Height*4))throw new Exception("Frame dimensions do not match panel");
  GCHandle pinned=GCHandle.Alloc(bytes,GCHandleType.Pinned);IntPtr picture=Marshal.AllocHGlobal(16);try{Marshal.WriteInt32(picture,0,Width);Marshal.WriteInt32(picture,4,Height);Marshal.WriteIntPtr(picture,8,pinned.AddrOfPinnedObject());return Send(Device,picture,false);}finally{Marshal.FreeHGlobal(picture);pinned.Free();}
 }
 static int Main(string[] args){
  Console.OutputEncoding=new UTF8Encoding(false);bool serial=false;
  try{
   if(args.Length!=2)throw new Exception("Expected transport and device path");serial=args[0]=="serial";if(serial)OpenSerial(args[1]);else if(args[0]=="sdk")OpenSdk(args[1]);else throw new Exception("Unknown transport");
   var input=new BinaryReader(Console.OpenStandardInput());long frames=0;
   while(true){int length;try{length=input.ReadInt32();}catch(EndOfStreamException){break;}if(length==0)break;if(length<1||length>33554432)throw new Exception("Invalid frame length");byte[] bytes=input.ReadBytes(length);if(bytes.Length!=length)throw new EndOfStreamException();int result=WriteFrame(bytes,serial);if(result!=0&&result!=-5)throw new Exception("Screen transfer failed: "+result);if(result==0)frames++;Emit(new {type="frame",frames=frames,code=result});}
   return 0;
  }catch(Exception ex){Emit(new {type="error",error=ex.Message});return 1;}
  finally{if(Port!=null){try{Port.Close();Port.Dispose();}catch{}}if(Started){try{Stop();}catch{}}}
 }
}
