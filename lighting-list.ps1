$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$lampType=[Windows.Devices.Lights.LampArray,Windows.Devices.Lights,ContentType=WindowsRuntime]
$op=[Windows.Devices.Enumeration.DeviceInformation,Windows.Devices.Enumeration,ContentType=WindowsRuntime]::FindAllAsync($lampType::GetDeviceSelector())
$method=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0]
$task=$method.MakeGenericMethod([Windows.Devices.Enumeration.DeviceInformationCollection,Windows.Devices.Enumeration,ContentType=WindowsRuntime]).Invoke($null,@($op));$task.Wait()
$lighting=Get-ItemProperty 'HKCU:\Software\Microsoft\Lighting' -ErrorAction SilentlyContinue
@{devices=@($task.Result | ForEach-Object {@{id=$_.Id;name=$_.Name}});settings=@{enabled=($lighting.AmbientLightingEnabled -ne 0);foreground=($lighting.ControlledByForegroundApp -ne 0);vendorRunning=(@(Get-Process -Name GCC,RGBFusion -ErrorAction SilentlyContinue).Count -gt 0)}} | ConvertTo-Json -Compress -Depth 4
