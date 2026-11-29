// Rios敖丙. Independent HID interop and runtime color transport for ITE 5711.
// Only volatile lighting commands are exposed; no flash, calibration or SMBus operations.
using System;using System.IO;using System.Text;using System.Runtime.InteropServices;using Microsoft.Win32.SafeHandles;using System.Web.Script.Serialization;
class LightingBridge {
 static JavaScriptSerializer Json=new JavaScriptSerializer();static SafeFileHandle Device;static bool TookLamp;static string DevicePath;static int Usage,UsagePage;
 [StructLayout(LayoutKind.Sequential)]struct InterfaceData{public int Size;public Guid Class;public int Flags;public IntPtr Reserved;}
 [DllImport("hid.dll")]static extern void HidD_GetHidGuid(out Guid guid);
 [DllImport("hid.dll",SetLastError=true)]static extern bool HidD_GetPreparsedData(SafeFileHandle device,out IntPtr data);
 [DllImport("hid.dll")]static extern bool HidD_FreePreparsedData(IntPtr data);
 [DllImport("hid.dll")]static extern int HidP_GetCaps(IntPtr data,IntPtr caps);
 [DllImport("hid.dll",SetLastError=true)]static extern bool HidD_SetFeature(SafeFileHandle device,byte[] bytes,int size);
 [DllImport("hid.dll",SetLastError=true)]static extern bool HidD_GetFeature(SafeFileHandle device,byte[] bytes,int size);
 [DllImport("setupapi.dll",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr SetupDiGetClassDevs(ref Guid guid,IntPtr enumerator,IntPtr parent,uint flags);
 [DllImport("setupapi.dll",SetLastError=true)]static extern bool SetupDiEnumDeviceInterfaces(IntPtr set,IntPtr info,ref Guid guid,uint index,ref InterfaceData data);
 [DllImport("setupapi.dll",CharSet=CharSet.Unicode,SetLastError=true)]static extern bool SetupDiGetDeviceInterfaceDetail(IntPtr set,ref InterfaceData data,IntPtr detail,int size,out int required,IntPtr info);
 [DllImport("setupapi.dll")]static extern bool SetupDiDestroyDeviceInfoList(IntPtr set);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]static extern SafeFileHandle CreateFile(string path,uint access,uint share,IntPtr security,uint disposition,uint flags,IntPtr template);
 static void Emit(object value){Console.WriteLine(Json.Serialize(value));Console.Out.Flush();}
 static void Command(byte command,byte value){var bytes=new byte[64];bytes[0]=0xcc;bytes[1]=command;bytes[2]=value;Write(bytes);}
 static void Write(byte[] bytes){if(!HidD_SetFeature(Device,bytes,64))throw new Exception("灯光传输失败，Windows 错误 "+Marshal.GetLastWin32Error());}
 static byte[] Open(){
  Guid guid;HidD_GetHidGuid(out guid);IntPtr set=SetupDiGetClassDevs(ref guid,IntPtr.Zero,IntPtr.Zero,18);
  try{for(uint i=0;i<128;i++){
   var data=new InterfaceData();data.Size=Marshal.SizeOf(typeof(InterfaceData));if(!SetupDiEnumDeviceInterfaces(set,IntPtr.Zero,ref guid,i,ref data))break;
   int required;SetupDiGetDeviceInterfaceDetail(set,ref data,IntPtr.Zero,0,out required,IntPtr.Zero);if(required<8||required>65536)continue;
   IntPtr detail=Marshal.AllocHGlobal(required);string path;try{Marshal.WriteInt32(detail,IntPtr.Size==8?8:6);if(!SetupDiGetDeviceInterfaceDetail(set,ref data,detail,required,out required,IntPtr.Zero))continue;path=Marshal.PtrToStringUni(IntPtr.Add(detail,4));}finally{Marshal.FreeHGlobal(detail);}
   if(path==null||!path.ToLowerInvariant().Contains("vid_048d&pid_5711")||!path.ToLowerInvariant().Contains("mi_01"))continue;
   var handle=CreateFile(path,0xc0000000,3,IntPtr.Zero,3,0,IntPtr.Zero);if(handle.IsInvalid){handle.Dispose();continue;}
   IntPtr preparsed;if(!HidD_GetPreparsedData(handle,out preparsed)){handle.Dispose();continue;}IntPtr caps=Marshal.AllocHGlobal(128);int feature;
   try{if(HidP_GetCaps(preparsed,caps)!=0x110000){handle.Dispose();continue;}feature=(ushort)Marshal.ReadInt16(caps,8);Usage=(ushort)Marshal.ReadInt16(caps,0);UsagePage=(ushort)Marshal.ReadInt16(caps,2);}finally{Marshal.FreeHGlobal(caps);HidD_FreePreparsedData(preparsed);}
   if(feature!=64||Usage!=0xcc||UsagePage!=0xff89){handle.Dispose();continue;}Device=handle;
   try{Command(0x60,0);var report=new byte[64];report[0]=0xcc;if(HidD_GetFeature(Device,report,64)&&report[0]==0xcc){DevicePath=path;return report;}}catch{}Device.Dispose();Device=null;
  }}finally{SetupDiDestroyDeviceInfoList(set);}throw new Exception("未检测到可用的 ITE 5711 灯控接口，请退出 GCC / RGB Fusion 后重试。");
 }
 static void Color(int r,int g,int b){for(int zone=0;zone<11;zone++){var packet=new byte[64];packet[0]=0xcc;packet[1]=(byte)(zone<8?0x20+zone:0x90+zone-8);int mask=1<<zone;packet[2]=(byte)(mask&255);packet[3]=(byte)(mask>>8);packet[11]=1;packet[12]=255;packet[14]=(byte)b;packet[15]=(byte)g;packet[16]=(byte)r;Write(packet);}var apply=new byte[64];apply[0]=0xcc;apply[1]=0x28;apply[2]=0xff;apply[3]=7;Write(apply);}
 static int Main(string[] args){Console.OutputEncoding=new UTF8Encoding(false);try{
  var report=Open();string name=Encoding.ASCII.GetString(report,12,28).Trim('\0',' ');Emit(new {type="device",name=name,controller="ITE 5711",lampSupported=(report[11]&2)!=0,usage=Usage,usagePage=UsagePage,number=report[2],path=DevicePath,report=BitConverter.ToString(report)});if(args.Length==1&&args[0]=="probe")return 0;
  if(args.Length!=1||args[0]!="run")throw new Exception("Invalid mode");
  string line;bool ready=false;while((line=Console.ReadLine())!=null){if(line=="stop")break;var fields=line.Split(',');if(fields.Length!=3)throw new Exception("Invalid color");var rgb=new int[3];for(int i=0;i<3;i++){rgb[i]=int.Parse(fields[i]);if(rgb[i]<0||rgb[i]>255)throw new Exception("Invalid color range");}
   if(!ready){if((report[11]&2)!=0){Command(0x48,0);TookLamp=true;}Command(0x31,0);Command(0x32,0);}
   Color(rgb[0],rgb[1],rgb[2]);if(!ready){ready=true;Emit(new {type="ready",name=name});}Emit(new {type="frame"});
  }return 0;
 }catch(Exception error){Emit(new {type="error",error=error.Message});return 1;}finally{if(Device!=null){if(TookLamp){try{Command(0x48,1);}catch{}}Device.Dispose();}}
 }
}
