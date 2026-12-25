# Lyra guard: a Claude Code PreToolUse hook for shell commands.
# deny = never run. ask = the user must confirm. Anything else follows the normal permission rules.
# This is a safety net against mistakes, not a sandbox: it only knows the patterns below.
$ErrorActionPreference = 'Stop'

$deny = @(
    @('\b(Set|Add|Remove)-MpPreference\b', 'changes antivirus settings, which the user does in Windows Security'),
    @('\b(WinDefend|MpsSvc|wscsvc)\b.*\b(stop|config|delete|disabled)\b|\b(stop|config|delete|Stop-Service|Set-Service)\b.*\b(WinDefend|MpsSvc|wscsvc)\b', 'changes a Windows security service'),
    @('Set-NetFirewallProfile\b.*-Enabled|netsh\s+advfirewall\s+set\b.*\bstate\b', 'switches the firewall'),
    @('\bslmgr(\.vbs)?\b.*[/-]skms', 'points Windows activation at another server'),
    @('\|\s*(iex|Invoke-Expression|bash|sh)\b|\b(iex|Invoke-Expression)\b.*https?:', 'runs downloaded or generated text as code'),
    @('\b(Format-Volume|Clear-Disk|Initialize-Disk|Remove-Partition|diskpart)\b|(^|[;&|]\s*)format(\.com)?\s+[a-z]:', 'erases a disk or partition'),
    @('\brm\s+(-\S+\s+)*-\w*r\w*\s+(-\S+\s+)*["'']?(/|~|\$HOME|(/[a-z]|[a-z]:)[\\/]?)[\\/]?["'']?\*?\s*($|[;&|])', 'deletes a whole drive or home folder'),
    @('\b(Remove-Item|ri|rd|rmdir|del)\b.*\s["'']?([a-z]:|~|\$HOME|\$env:USERPROFILE|[a-z]:[\\/](Windows|Users))[\\/]?["'']?\*?(\s|$|[;&|])', 'deletes a whole drive, home or system folder')
)

$ask = @(
    @('\brm\s+(-\S+\s+)*(-\w*r|--recursive)|\b(Remove-Item|ri)\b.*\s-r|\b(rd|rmdir|del)\b.*\s/s\b', 'deletes a folder with everything in it'),
    @('\bClear-RecycleBin\b', 'permanently empties the Recycle Bin'),
    @('\breg(\.exe)?\s+(add|delete|import)\b|\b(Set|New|Remove|Clear)-Item(Property)?\b.*(HKLM|HKCU|Registry::)', 'changes the registry'),
    @('\b(bcdedit|bootrec|mbr2gpt)\b', 'can change boot settings'),
    @('\bshutdown(\.exe)?\s+[/-]|\b(Restart|Stop)-Computer\b', 'restarts or shuts down the PC'),
    @('\b(Stop|Set|Remove|Disable)-(Service|NetAdapter|ScheduledTask)\b|\bsc(\.exe)?\s+(stop|config|delete)\b|\bnet\s+stop\b', 'changes a service, network adapter or scheduled task'),
    @('\bwinget\s+(install|uninstall|upgrade)\b|\bUninstall-Package\b|\bRemove-AppxPackage\b|\bmsiexec\b', 'installs or removes programs'),
    @('\b(Disable|Suspend)-BitLocker\b|\bmanage-bde\b.*-(off|protectors)', 'changes BitLocker'),
    @('\bgit\b.*\spush\b', 'publishes to a public repository')
)

function Send-Decision($decision, $reason) {
    @{ hookSpecificOutput = @{
        hookEventName = 'PreToolUse'
        permissionDecision = $decision
        permissionDecisionReason = "Lyra guard: this command $reason."
    } } | ConvertTo-Json -Compress
    exit 0
}

try {
    $reader = New-Object IO.StreamReader([Console]::OpenStandardInput(), [Text.Encoding]::UTF8)
    $command = [string](($reader.ReadToEnd() | ConvertFrom-Json).tool_input.command)
    # Check line by line, with line continuations joined.
    $lines = ($command -replace '[\\`]\r?\n', ' ') -split '\r?\n'
    foreach ($rule in $deny) { foreach ($line in $lines) { if ($line -match $rule[0]) { Send-Decision 'deny' $rule[1] } } }
    foreach ($rule in $ask) { foreach ($line in $lines) { if ($line -match $rule[0]) { Send-Decision 'ask' $rule[1] } } }
    exit 0
}
catch {
    # If the guard itself breaks, block the command instead of letting it through unchecked.
    [Console]::Error.WriteLine('Lyra guard failed: ' + $_.Exception.Message)
    exit 2
}
