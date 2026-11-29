$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
$sensorNamespace=$null
foreach($candidate in @('root/LibreHardwareMonitor','root/OpenHardwareMonitor')){try{$null=Get-CimClass -Namespace $candidate -ClassName Sensor -ErrorAction Stop;$sensorNamespace=$candidate;break}catch{}}
while($true){
 try{
  $processor=Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'" -ErrorAction Stop
  $os=Get-CimInstance Win32_OperatingSystem -ErrorAction Stop
  $total=[double]$os.TotalVisibleMemorySize*1024;$used=$total-[double]$os.FreePhysicalMemory*1024
  $temp=$null
  if($sensorNamespace){try{$sensors=@(Get-CimInstance -Namespace $sensorNamespace -ClassName Sensor -Filter "SensorType='Temperature'" -ErrorAction Stop | Where-Object {($_.Identifier -match '/(intelcpu|amdcpu)/' -or $_.Parent -match '/(intelcpu|amdcpu)/') -and $_.Name -match 'Package|Tctl|Tdie|Core Max'});if($sensors.Count -gt 0){$value=[double]$sensors[0].Value;if($value -gt -20 -and $value -lt 150){$temp=$value}}}catch{}}
  @{timestamp=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();cpu=[Math]::Max(0,[Math]::Min(100,[double]$processor.PercentProcessorTime));memoryTotalGB=$total/1GB;memoryUsedGB=$used/1GB;memoryPercent=$used/$total*100;cpuTemperature=$temp;temperatureSource=$sensorNamespace;temperatureNote= $(if($null -eq $temp){'没有可用的 CPU 温度传感器提供程序'}else{''})}|ConvertTo-Json -Compress
 }catch{@{timestamp=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();cpu=$null;memoryPercent=$null;cpuTemperature=$null;error=$_.Exception.Message}|ConvertTo-Json -Compress}
 Start-Sleep -Seconds 2
}
