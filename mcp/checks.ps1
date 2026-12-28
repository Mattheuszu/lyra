# Lyra checks for the MCP server. Read-only: nothing on the PC is changed, no admin rights needed.
# Only the check name and the number of days come in from outside, and both are limited here.
param(
    [Parameter(Mandatory)][ValidateSet('load', 'space', 'errors', 'startup', 'security', 'network')][string]$Check,
    [ValidateRange(1, 30)][int]$Days = 7
)
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::InvariantCulture
function GB($bytes) { '{0:0.0} GB' -f ($bytes / 1GB) }
function Stamp($time) { if ($time) { ([datetime]$time).ToString('yyyy-MM-dd HH:mm') } else { 'unknown' } }

function Get-Load {
    # Two raw counter readings, so that the total covers the same seconds as the list of programs.
    # The ready-made percentage is a single moment and can show 0 % on a busy PC.
    $cpuBefore = Get-CimInstance Win32_PerfRawData_PerfOS_Processor -Filter "Name='_Total'"
    $before = @{}
    foreach ($p in Get-Process) { if ($null -ne $p.CPU) { $before[$p.Id] = $p.CPU } }
    $watch = [Diagnostics.Stopwatch]::StartNew()
    Start-Sleep -Milliseconds 2500
    $after = @(Get-Process | Where-Object { $_.Id -ne 0 -and $_.Id -ne $PID })
    $watch.Stop()
    $cpuAfter = Get-CimInstance Win32_PerfRawData_PerfOS_Processor -Filter "Name='_Total'"
    $cpu = $null
    if ($cpuBefore -and $cpuAfter -and $cpuAfter.Timestamp_Sys100NS -gt $cpuBefore.Timestamp_Sys100NS) {
        # This counter holds the idle time.
        $idle = ($cpuAfter.PercentProcessorTime - $cpuBefore.PercentProcessorTime) / ($cpuAfter.Timestamp_Sys100NS - $cpuBefore.Timestamp_Sys100NS)
        $cpu = [Math]::Min(100, [Math]::Max(0, 100 * (1 - $idle)))
    }
    $share = 100 / ($watch.Elapsed.TotalSeconds * [Environment]::ProcessorCount)
    $rows = $after | Group-Object ProcessName | ForEach-Object {
        $used = 0.0; $memory = 0.0
        foreach ($p in $_.Group) {
            $memory += $p.PrivateMemorySize64
            if ($null -ne $p.CPU -and $before.ContainsKey($p.Id)) { $used += $p.CPU - $before[$p.Id] }
        }
        [pscustomobject]@{ Name = $_.Name; Count = $_.Count; Cpu = $used * $share; Memory = $memory }
    }
    $os = Get-CimInstance Win32_OperatingSystem
    'CPU in use: ' + $(if ($null -ne $cpu) { '{0:0.0} %, measured over about 2.5 seconds' -f $cpu } else { 'could not read' })
    'Memory in use: {0:0.0} of {1:0.0} GB' -f (($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1MB), ($os.TotalVisibleMemorySize / 1MB)
    'Running since: ' + (Stamp $os.LastBootUpTime)
    ''
    'Most CPU in the same time (share of the whole processor):'
    $busy = @($rows | Where-Object { $_.Cpu -ge 0.5 } | Sort-Object Cpu -Descending | Select-Object -First 8)
    if ($busy.Count) { $busy | ForEach-Object { '  {0}: {1:0.0} %, processes: {2}' -f $_.Name, $_.Cpu, $_.Count } } else { '  nothing above 0.5 %' }
    ''
    'Most memory:'
    $rows | Sort-Object Memory -Descending | Select-Object -First 8 | ForEach-Object { '  {0}: {1}, processes: {2}' -f $_.Name, (GB $_.Memory), $_.Count }
    ''
    'Not covered: CPU time of some protected Windows processes, graphics card load, temperatures.'
}

function Get-FolderSize($path) {
    if (-not $path -or -not (Test-Path -LiteralPath $path)) { return 'not found' }
    $watch = [Diagnostics.Stopwatch]::StartNew()
    $sum = 0L; $files = 0; $skipped = 0; $cut = $false
    $todo = New-Object 'Collections.Generic.Stack[IO.DirectoryInfo]'
    $todo.Push([IO.DirectoryInfo]$path)
    while ($todo.Count -and -not $cut) {
        $dir = $todo.Pop()
        try {
            foreach ($item in $dir.EnumerateFileSystemInfos()) {
                # Links lead to other places and would be counted twice.
                if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
                if ($item -is [IO.DirectoryInfo]) { $todo.Push($item) } else { $sum += $item.Length; $files++ }
                if ($watch.Elapsed.TotalSeconds -gt 8) { $cut = $true; break }
            }
        } catch { $skipped++ }
    }
    $note = ''
    if ($cut) { $note += ', stopped after 8 seconds, so the real size is larger' }
    if ($skipped) { $note += ", folders without access: $skipped" }
    (GB $sum) + ", files: $files" + $note
}

function Get-Space {
    'Drives:'
    Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {
        '  {0} {1} free of {2} ({3:0} % free)' -f $_.DeviceID, (GB $_.FreeSpace), (GB $_.Size), $(if ($_.Size) { 100 * $_.FreeSpace / $_.Size } else { 0 })
    }
    ''
    'Places that often fill up:'
    '  Temporary files (user): ' + (Get-FolderSize ([IO.Path]::GetTempPath()))
    '  Temporary files (Windows): ' + (Get-FolderSize "$env:SystemRoot\Temp")
    $downloads = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path
    '  Downloads: ' + (Get-FolderSize $downloads)
    $bin = @((New-Object -ComObject Shell.Application).NameSpace(10).Items())
    $size = 0L; foreach ($item in $bin) { $size += [int64]$item.ExtendedProperty('Size') }
    '  Recycle Bin: ' + (GB $size) + ', items: ' + $bin.Count
    foreach ($file in 'hiberfil.sys', 'pagefile.sys') {
        $info = Get-ChildItem -LiteralPath "$env:SystemDrive\" -Filter $file -Force
        if ($info) { '  ' + $file + ': ' + (GB $info.Length) }
    }
    ''
    'Not covered: sizes of programs and games, restore points.'
}

function Get-Errors {
    $limit = 3000
    $span = [int64]$Days * 86400000
    foreach ($log in 'System', 'Application') {
        "$log log, errors and critical events, last $Days days:"
        $groups = @{}; $count = 0; $reader = $null
        try {
            $query = New-Object Diagnostics.Eventing.Reader.EventLogQuery($log, 'LogName', "*[System[(Level=1 or Level=2) and TimeCreated[timediff(@SystemTime) <= $span]]]")
            $query.ReverseDirection = $true
            $reader = New-Object Diagnostics.Eventing.Reader.EventLogReader($query)
            while ($count -lt $limit -and ($e = $reader.ReadEvent())) {
                $count++
                # A crash or hang of a program: count each program on its own.
                $program = ''
                if (($e.ProviderName -eq 'Application Error' -or $e.ProviderName -eq 'Application Hang') -and $e.Properties.Count) { $program = [string]$e.Properties[0].Value }
                $key = $e.ProviderName + '|' + $e.Id + '|' + $program
                if (-not $groups.ContainsKey($key)) {
                    $text = ''
                    try { $text = [string]$e.FormatDescription() } catch { }
                    $text = ($text -replace '\s+', ' ').Trim()
                    if ($text.Length -gt 2000) { $text = $text.Substring(0, 2000) }  # server.js shortens it further, after hiding personal details
                    $groups[$key] = [pscustomobject]@{ Provider = $e.ProviderName; Id = $e.Id; Program = $program; Count = 0; Last = $e.TimeCreated; Text = $text }
                }
                $groups[$key].Count++
            }
        } catch { "  could not read this log"; ''; continue } finally { if ($reader) { $reader.Dispose() } }
        if (-not $count) { '  none'; ''; continue }
        "  total: $count" + $(if ($count -ge $limit) { ' (only the newest are counted)' }) + ", different: $($groups.Count)"
        # The ten most frequent, then every crash and every sign of a hardware fault or sudden restart, however rare.
        $sorted = @($groups.Values | Sort-Object @{ Expression = 'Count'; Descending = $true }, @{ Expression = 'Last'; Descending = $true })
        $rest = @($sorted | Select-Object -Skip 10)
        $rare = @($rest | Where-Object { $_.Program -or $_.Id -eq 6008 -or $_.Provider -match 'Kernel-Power|BugCheck|SystemErrorReporting|WHEA|^disk$|Ntfs|stornvme|Display' } | Select-Object -First 20)
        @($sorted | Select-Object -First 10) + $rare | ForEach-Object {
            '  {0}x {1}, id {2}{3}, last {4}: {5}' -f $_.Count, $_.Provider, $_.Id, $(if ($_.Program) { ', ' + $_.Program }), (Stamp $_.Last), $_.Text
        }
        if ($rest.Count -gt $rare.Count) { "  not listed: $($rest.Count - $rare.Count) other kinds, less frequent" }
        ''
    }
    'Some repeated errors are normal in Windows. A count alone does not prove a fault.'
}

function Get-ProgramFile($command) {
    $command = [Environment]::ExpandEnvironmentVariables([string]$command)
    if ($command -match '^\s*"([^"]+)"') { return $Matches[1] }
    if ($command -match '^\s*(.+?\.(exe|cmd|bat|vbs|lnk))(\s|$)') { return $Matches[1] }
    ($command.Trim() -split '\s+')[0]
}

function Get-Startup {
    $run = 'Software\Microsoft\Windows\CurrentVersion\Run'
    $approved = 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved'
    $places = @(
        @("HKCU:\$run", "HKCU:\$approved\Run", 'this user'),
        @("HKLM:\$run", "HKLM:\$approved\Run", 'all users'),
        @('HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run', "HKLM:\$approved\Run32", 'all users, 32-bit'))
    $rows = foreach ($place in $places) {
        $key = Get-Item -LiteralPath $place[0]; $states = Get-Item -LiteralPath $place[1]
        if ($key) { foreach ($name in $key.GetValueNames()) {
            if ($name) { [pscustomobject]@{ Name = $name; File = Get-ProgramFile $key.GetValue($name); State = $(if ($states) { $states.GetValue($name) }); Where = $place[2] } } } }
    }
    $folders = @(
        @([Environment]::GetFolderPath('Startup'), "HKCU:\$approved\StartupFolder", 'startup folder, this user'),
        @([Environment]::GetFolderPath('CommonStartup'), "HKLM:\$approved\StartupFolder", 'startup folder, all users'))
    $rows = @($rows) + @(foreach ($place in $folders) {
        $states = Get-Item -LiteralPath $place[1]
        Get-ChildItem -LiteralPath $place[0] -File | Where-Object { $_.Name -ne 'desktop.ini' } | ForEach-Object {
            [pscustomobject]@{ Name = $_.Name; File = ''; State = $(if ($states) { $states.GetValue($_.Name) }); Where = $place[2] } }
    })
    $rows = @($rows | Where-Object { $_ } | ForEach-Object {
        # The first byte is odd when the entry is switched off in Task Manager.
        $off = $_.State -and ($_.State[0] -band 1)
        $maker = ''; if ($_.File -and (Test-Path -LiteralPath $_.File)) { $maker = [Diagnostics.FileVersionInfo]::GetVersionInfo($_.File).CompanyName }
        [pscustomobject]@{ On = -not $off; Line = '  {0} ({1}{2})' -f $_.Name, $(if ($maker) { $maker.Trim() + ', ' }), $_.Where } })
    $on = @($rows | Where-Object { $_.On }); $off = @($rows | Where-Object { -not $_.On })
    "Start with Windows: $($on.Count)"; $on | ForEach-Object { $_.Line }
    ''
    "Switched off by the user: $($off.Count)"; $off | ForEach-Object { $_.Line }
    ''
    'Not covered: Microsoft Store apps, services and scheduled tasks that start by themselves.'
}

function Get-Security {
    function YesNo($value) { if ($null -eq $value) { 'could not read' } elseif ($value) { 'on' } else { 'OFF' } }
    $products = @(Get-CimInstance -Namespace root\SecurityCenter2 -ClassName AntiVirusProduct)
    foreach ($p in $products) { 'Antivirus: {0}, {1}, signatures {2}' -f $p.displayName, (YesNo ([bool]($p.productState -band 0x1000))), $(if ($p.productState -band 0x10) { 'OUT OF DATE' } else { 'up to date' }) }
    if (-not $products.Count) { 'Antivirus: could not read the Windows list' }
    $d = Get-MpComputerStatus
    if ($d) {
        'Defender real-time protection: ' + (YesNo $d.RealTimeProtectionEnabled) + ', tamper protection: ' + (YesNo $d.IsTamperProtected)
        'Defender signatures: ' + (Stamp $d.AntivirusSignatureLastUpdated) + ', last quick scan: ' + (Stamp $d.QuickScanEndTime)
    } else { 'Defender: could not read' }
    # ActiveStore: what is in force now, group policy included.
    $profiles = @(Get-NetFirewallProfile -PolicyStore ActiveStore)
    'Firewall: ' + $(if ($profiles.Count) { ($profiles | ForEach-Object { $_.Name + ' ' + $(switch ([int]$_.Enabled) { 1 { 'on' } 0 { 'OFF' } default { 'unclear' } }) }) -join ', ' } else { 'could not read' })
    $networks = @(Get-NetConnectionProfile | ForEach-Object { [string]$_.NetworkCategory } | Sort-Object -Unique)
    'Network type now (decides which firewall profile is used): ' + $(if ($networks.Count) { $networks -join ', ' } else { 'could not read' })
    'Questions before admin changes (UAC): ' + (YesNo (Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Policies\System').EnableLUA)
    'Secure Boot: ' + (YesNo (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\SecureBoot\State').UEFISecureBootEnabled)
    $fixes = @(Get-HotFix | Where-Object { $_.InstalledOn } | Sort-Object InstalledOn -Descending | Select-Object -First 3)
    'Newest Windows updates: ' + $(if ($fixes.Count) { ($fixes | ForEach-Object { $_.HotFixID + ' (' + $_.InstalledOn.ToString('yyyy-MM-dd') + ')' }) -join ', ' } else { 'could not read' })
    $restart = (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') -or (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired')
    'Restart waiting for updates: ' + $(if ($restart) { 'yes' } else { 'no' })
    ''
    'Not covered, needs admin rights: BitLocker, antivirus exclusions, disk wear.'
}

function Test-Ping($target) {
    $ping = New-Object Net.NetworkInformation.Ping; $times = @(); $sent = 10
    for ($i = 0; $i -lt $sent; $i++) {
        try { $reply = $ping.Send($target, 1000); if ($reply.Status -eq 'Success') { $times += [double]$reply.RoundtripTime } } catch { }
        Start-Sleep -Milliseconds 100
    }
    $ping.Dispose()
    if (-not $times.Count) { return "no answer to $sent pings" }
    $m = $times | Measure-Object -Average -Minimum -Maximum
    'lost {0} of {1}, average {2:0} ms, lowest {3:0} ms, highest {4:0} ms' -f ($sent - $times.Count), $sent, $m.Average, $m.Minimum, $m.Maximum
}

function Get-Network {
    $route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' | Sort-Object { $_.RouteMetric + $_.InterfaceMetric } | Select-Object -First 1
    if (-not $route) { 'No route to the internet was found: the PC is not connected.'; return }
    $adapter = Get-NetAdapter -InterfaceIndex $route.InterfaceIndex
    'Connected through: ' + $(if ($adapter) { $adapter.InterfaceDescription + ', ' + $adapter.LinkSpeed } else { 'unknown adapter' })
    'Router: ' + $(if ($route.NextHop -ne '0.0.0.0') { Test-Ping $route.NextHop } else { 'none (a VPN or a direct connection)' })
    'Internet (1.1.1.1): ' + (Test-Ping '1.1.1.1')
    $watch = [Diagnostics.Stopwatch]::StartNew()
    try { $null = [Net.Dns]::GetHostAddresses('example.com'); 'Name lookup (example.com): {0:0} ms' -f $watch.Elapsed.TotalMilliseconds } catch { 'Name lookup (example.com): failed' }
    ''
    'A slow router answer points to Wi-Fi or the cable. A fast router and a slow internet answer point past the router.'
    'Some routers ignore pings. Not covered: download speed.'
}

switch ($Check) {
    'load' { Get-Load }
    'space' { Get-Space }
    'errors' { Get-Errors }
    'startup' { Get-Startup }
    'security' { Get-Security }
    'network' { Get-Network }
}
