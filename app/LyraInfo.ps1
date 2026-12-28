$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
# Lyra PC info: read-only. Nothing is changed, no admin rights needed.
function Sec($t) { ''; '=== ' + $t + ' ===' }

$os = Get-CimInstance Win32_OperatingSystem
Sec 'Windows'
'Name: ' + $os.Caption
'Version: ' + $os.Version + ' (build ' + $os.BuildNumber + ')'
'Installed: ' + $os.InstallDate
'Last boot: ' + $os.LastBootUpTime

Sec 'Activation'
$map = @{0='Unlicensed';1='Licensed';2='OOB grace';3='OOT grace';4='Non-genuine grace';5='Notification';6='Extended grace'}
# The ID stands for Windows itself. Filtering inside WMI takes 0.4 s instead of 9.
$lic = Get-CimInstance SoftwareLicensingProduct -Filter "ApplicationID='55c92734-d682-4d71-983e-d6ec3f16059f' AND PartialProductKey IS NOT NULL" | Select-Object -First 1
if ($lic) { 'Status: ' + $map[[int]$lic.LicenseStatus] } else { 'Status: could not read' }

Sec 'Board and BIOS'
$b = Get-CimInstance Win32_BaseBoard
'Board: ' + $b.Manufacturer + ' ' + $b.Product
$bios = Get-CimInstance Win32_BIOS
'BIOS: ' + $bios.SMBIOSBIOSVersion + ', release ' + $bios.ReleaseDate

Sec 'CPU'
Get-CimInstance Win32_Processor | ForEach-Object { $_.Name.Trim() + ', ' + $_.NumberOfCores + ' cores / ' + $_.NumberOfLogicalProcessors + ' threads, max ' + $_.MaxClockSpeed + ' MHz' }

Sec 'Memory'
$mods = @(Get-CimInstance Win32_PhysicalMemory)
'Total: ' + [math]::Round((($mods | Measure-Object Capacity -Sum).Sum) / 1GB) + ' GB in ' + $mods.Count + ' modules'
$mods | ForEach-Object { '  ' + $_.Manufacturer.Trim() + ' ' + $_.PartNumber.Trim() + ', ' + [math]::Round($_.Capacity / 1GB) + ' GB @ ' + $_.ConfiguredClockSpeed + ' MHz' }
'In use now: ' + [math]::Round(($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1MB, 1) + ' of ' + [math]::Round($os.TotalVisibleMemorySize / 1MB, 1) + ' GB'

Sec 'Graphics'
Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name + ', driver ' + $_.DriverVersion + ' (' + $_.DriverDate + ')' }

Sec 'Disks'
Get-CimInstance Win32_DiskDrive | ForEach-Object { $_.Model.Trim() + ', ' + [math]::Round($_.Size / 1GB) + ' GB, ' + $_.InterfaceType + ', ' + $_.Status }
Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object { $_.DeviceID + ' ' + [math]::Round($_.Size / 1GB) + ' GB total, ' + [math]::Round($_.FreeSpace / 1GB) + ' GB free' }

Sec 'Network'
Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | ForEach-Object { $_.Name + ', ' + $_.LinkSpeed + ', ' + $_.InterfaceDescription }
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | ForEach-Object { $_.InterfaceAlias + ': ' + $_.IPAddress }

Sec 'Security'
$d = Get-MpComputerStatus
if ($d) { 'Defender real-time protection: ' + $d.RealTimeProtectionEnabled + ', signatures updated ' + $d.AntivirusSignatureLastUpdated } else { 'Defender: could not read' }

Sec 'Startup programs'
Get-CimInstance Win32_StartupCommand | ForEach-Object { $_.Name + ' (' + $_.Location + ')' }

Sec 'Installed programs (first 40)'
Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*' | Where-Object { $_.DisplayName } | Select-Object -ExpandProperty DisplayName | Sort-Object -Unique | Select-Object -First 40

Sec 'Report'
'Created: ' + (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
