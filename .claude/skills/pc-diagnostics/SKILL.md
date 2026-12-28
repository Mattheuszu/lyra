---
name: pc-diagnostics
description: Read-only diagnosis of a Windows PC. Use when the user says their computer is slow, hot, loud, unstable, short on disk space or has network trouble, or asks for a PC check, health report or upgrade advice.
hooks:
  PreToolUse:
    - matcher: "Bash|PowerShell"
      hooks:
        - type: command
          shell: powershell
          command: '$root = if ($env:CLAUDE_PLUGIN_ROOT) { $env:CLAUDE_PLUGIN_ROOT } else { $env:CLAUDE_PROJECT_DIR }; powershell -NoProfile -ExecutionPolicy Bypass -File "$root/.claude/hooks/guard.ps1"; exit $LASTEXITCODE'
          timeout: 15
---

# PC diagnostics

Find the likely cause from facts, without changing anything.

## 1. Collect

If the Lyra tools are available (`pc_report`, `current_load`, `disk_space`, `recent_errors`, `startup_programs`, `security_status`, `network_check`), use them: they are read-only and hide personal details. Start with `pc_report`, then only the ones that fit the symptom, and skip the commands in part 2 that they cover.

Without them, run from the repository root:

```
powershell -NoProfile -ExecutionPolicy Bypass -File app/LyraInfo.ps1
```

It covers Windows, activation, board and BIOS, CPU, memory, graphics, disks, network, Defender, startup and installed programs.

The script's report contains local IP addresses and program names. Keep it in the conversation. Do not save it into the repository or send it anywhere.

## 2. Follow the symptom

Run only what fits. All of these are read-only PowerShell.

Slow now (`CPU` here is total seconds since start, not current load):

```powershell
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Name, CPU, @{n='MB';e={[int]($_.WorkingSet64/1MB)}}
```

Crashes or freezes:

```powershell
Get-WinEvent -FilterHashtable @{LogName='System';Level=1,2;StartTime=(Get-Date).AddDays(-7)} -MaxEvents 30 | Select-Object TimeCreated, ProviderName, Id, Message
```

Disk suspected:

```powershell
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, HealthStatus, OperationalStatus
```

Network (router first, then the internet):

```powershell
Test-Connection (Get-NetRoute -DestinationPrefix 0.0.0.0/0 | Sort-Object RouteMetric | Select-Object -First 1).NextHop -Count 10
Test-Connection 1.1.1.1 -Count 10
```

- If the router answers fast and 1.1.1.1 does not, the problem is past the router. Test on a cable before blaming the PC.
- Windows does not report CPU temperature reliably. Ask the user to read it in HWiNFO.
- Disk wear, BitLocker and the Wi-Fi report need admin rights. Point to the LyraApp buttons, or ask the user to run the command as administrator.

## 3. Report

Answer in the user's language:

1. **Verdict**: one or two sentences.
2. **Findings**: a table with the finding, the evidence (the actual value) and the priority (high, medium, low). Only real problems. If the PC is healthy, say so.
3. **Fixes**: for each, the exact command or clicks, what changes, how to undo it. Do not run them.
4. **Not checked**: what could not be read, and why.

Then ask which fix to do first. Do one at a time, and measure the same value again afterwards.
