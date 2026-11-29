param([string]$Mode, [long]$Handle=0, [int]$X=0, [int]$Y=0, [int]$Width=0, [int]$Height=0)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class DesktopHost {
 public delegate bool EnumProc(IntPtr h, IntPtr l);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c,string n);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr p,IntPtr a,string c,string n);
 [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f,IntPtr l);
 [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h,uint m,IntPtr w,IntPtr l,uint flags,uint timeout,out IntPtr r);
 [DllImport("user32.dll", SetLastError=true)] public static extern IntPtr SetParent(IntPtr h,IntPtr p);
 [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h);
 [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr h);
 [DllImport("user32.dll")] public static extern IntPtr GetWindowDpiAwarenessContext(IntPtr h);
 [DllImport("user32.dll",EntryPoint="GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr h,int index);
 [DllImport("user32.dll",EntryPoint="SetWindowLongPtrW")] public static extern IntPtr SetWindowLongPtr(IntPtr h,int index,IntPtr value);
 [DllImport("user32.dll", SetLastError=true)] public static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
 [DllImport("user32.dll")] public static extern bool ScreenToClient(IntPtr h,ref POINT p);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out RECT r);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h,out RECT r);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h,System.Text.StringBuilder s,int n);
 [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h,uint f);
 [DllImport("user32.dll",CharSet=CharSet.Auto)] public static extern bool GetMonitorInfo(IntPtr h,ref MI i);
 [StructLayout(LayoutKind.Sequential)] public struct POINT {public int x,y;}
 [StructLayout(LayoutKind.Sequential)] public struct RECT {public int l,t,r,b;}
 [StructLayout(LayoutKind.Sequential)] public struct MI {public int size;public RECT monitor,work; public uint flags;}
 public static string HostLayout="not-found";
 public static IntPtr Worker(bool create) {
  var p=FindWindow("Progman",null); if(p==IntPtr.Zero){HostLayout="no-explorer-desktop";return IntPtr.Zero;} IntPtr r;
  if(create)SendMessageTimeout(p,0x052C,IntPtr.Zero,IntPtr.Zero,2,1000,out r);
  // Newer Explorer builds can place WorkerW under Progman rather than as a
  // top-level sibling. Select only a surface without the desktop-icon view.
  IntPtr nested=FindWindowEx(p,IntPtr.Zero,"WorkerW",null);
  while(nested!=IntPtr.Zero){if(FindWindowEx(nested,IntPtr.Zero,"SHELLDLL_DefView",null)==IntPtr.Zero){HostLayout="progman-child";return nested;}nested=FindWindowEx(p,nested,"WorkerW",null);}
  IntPtr worker=IntPtr.Zero;
  EnumWindows((h,l)=>{if(FindWindowEx(h,IntPtr.Zero,"SHELLDLL_DefView",null)!=IntPtr.Zero){var candidate=FindWindowEx(IntPtr.Zero,h,"WorkerW",null);if(candidate!=IntPtr.Zero&&FindWindowEx(candidate,IntPtr.Zero,"SHELLDLL_DefView",null)==IntPtr.Zero){worker=candidate;return false;}}return true;},IntPtr.Zero);
  HostLayout=worker==IntPtr.Zero?"not-found":"classic-sibling";return worker;
 }
 public static string DesktopInventory(){
  var entries=new System.Collections.Generic.List<string>();
  EnumWindows((h,l)=>{var name=new System.Text.StringBuilder(256);GetClassName(h,name,256);if(name.ToString()=="Progman"||name.ToString()=="WorkerW"){RECT rect;GetClientRect(h,out rect);entries.Add(name+":"+h.ToInt64()+":visible="+IsWindowVisible(h)+":size="+rect.r+"x"+rect.b+":icons="+(FindWindowEx(h,IntPtr.Zero,"SHELLDLL_DefView",null)!=IntPtr.Zero));}return true;},IntPtr.Zero);return String.Join("; ",entries.ToArray());
 }
 public static bool Fullscreen(){
  var h=GetForegroundWindow(); var s=new System.Text.StringBuilder(256);GetClassName(h,s,256);
  if(s.ToString()=="Progman" || s.ToString()=="WorkerW" || s.ToString()=="Shell_TrayWnd")return false;
  RECT r;GetWindowRect(h,out r);var mi=new MI();mi.size=Marshal.SizeOf(mi);GetMonitorInfo(MonitorFromWindow(h,2),ref mi);
  return r.l<=mi.monitor.l && r.t<=mi.monitor.t && r.r>=mi.monitor.r && r.b>=mi.monitor.b;
 }
}
'@
if($Mode -eq 'attach') {
 $parent=[DesktopHost]::Worker($true)
 if($parent -eq [IntPtr]::Zero){Start-Sleep -Milliseconds 200;$parent=[DesktopHost]::Worker($true)}
 if($parent -eq [IntPtr]::Zero){throw ('Windows desktop host not found. Restart Explorer and retry. '+[DesktopHost]::DesktopInventory())}
 $h=[IntPtr]$Handle
 [void][DesktopHost]::SetThreadDpiAwarenessContext([DesktopHost]::GetWindowDpiAwarenessContext($parent))
 $style=[DesktopHost]::GetWindowLongPtr($h,-16).ToInt64()
 $style=($style -band (-bnot [long]2147483648)) -bor [long]1073741824
 [void][DesktopHost]::SetWindowLongPtr($h,-16,[IntPtr]$style)
 [void][DesktopHost]::SetParent($h,$parent)
 $nativeError=[System.Runtime.InteropServices.Marshal]::GetLastWin32Error()
 if([DesktopHost]::GetParent($h) -ne $parent){throw "Cannot attach wallpaper to the desktop. Win32 error: $nativeError"}
 $point=New-Object DesktopHost+POINT; $point.x=$X; $point.y=$Y
 [void][DesktopHost]::ScreenToClient($parent,[ref]$point)
 if(-not [DesktopHost]::SetWindowPos($h,[IntPtr]::Zero,$point.x,$point.y,$Width,$Height,0x0050)){throw 'Cannot position the wallpaper window.'}
 Write-Output ('attached: '+[DesktopHost]::HostLayout)
} elseif($Mode -eq 'inspect') {
 $h=[IntPtr]$Handle; $parent=[DesktopHost]::GetParent($h)
 $childRect=New-Object DesktopHost+RECT; $parentRect=New-Object DesktopHost+RECT
 [void][DesktopHost]::GetClientRect($h,[ref]$childRect);[void][DesktopHost]::GetClientRect($parent,[ref]$parentRect)
 $name=New-Object System.Text.StringBuilder 256;[void][DesktopHost]::GetClassName($parent,$name,256)
 @{handle=$Handle;parent=$parent.ToInt64();parentClass=$name.ToString();visible=[DesktopHost]::IsWindowVisible($h);parentVisible=[DesktopHost]::IsWindowVisible($parent);width=$childRect.r;height=$childRect.b;parentWidth=$parentRect.r;parentHeight=$parentRect.b}|ConvertTo-Json -Compress
} elseif($Mode -eq 'diagnose') {
 $hostWindow=[DesktopHost]::Worker($false)
 @{desktopHost=$hostWindow.ToInt64();layout=[DesktopHost]::HostLayout;windows=[DesktopHost]::DesktopInventory();powershell=$PSVersionTable.PSVersion.ToString();process64=[Environment]::Is64BitProcess;os64=[Environment]::Is64BitOperatingSystem}|ConvertTo-Json -Compress
} elseif($Mode -eq 'watch') {
 while($true){$f=[DesktopHost]::Fullscreen(); Write-Output ([string]$f); Start-Sleep -Seconds 2}
}
