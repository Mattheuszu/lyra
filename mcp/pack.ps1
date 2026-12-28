# Builds dist\lyra.mcpb, the one-click file for the Claude desktop app.
# Needs Node.js. npx downloads the official packer once.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'; $stage = Join-Path $dist 'bundle'; $out = Join-Path $dist 'lyra.mcpb'
$null = New-Item -ItemType Directory -Force "$stage\mcp", "$stage\app"
Copy-Item "$root\mcp\server.js", "$root\mcp\redact.js", "$root\mcp\checks.ps1" "$stage\mcp" -Force
Copy-Item "$root\app\LyraInfo.ps1" "$stage\app" -Force
Copy-Item "$root\mcp\manifest.json", "$root\LICENSE" $stage -Force
# The largest picture in the .ico is already a PNG: copy its bytes as they are.
$ico = [IO.File]::ReadAllBytes("$root\app\Lyra.ico"); $best = $null
for ($i = 0; $i -lt [BitConverter]::ToUInt16($ico, 4); $i++) {
    $e = 6 + 16 * $i; $side = if ($ico[$e]) { [int]$ico[$e] } else { 256 }
    if (-not $best -or $side -gt $best.Side) { $best = @{ Side = $side; Size = [BitConverter]::ToInt32($ico, $e + 8); At = [BitConverter]::ToInt32($ico, $e + 12) } }
}
if ($best.Side -lt 256 -or $ico[$best.At + 1] -ne 0x50) { throw 'Lyra.ico has no 256 pixel PNG picture.' }
$png = New-Object byte[] $best.Size; [Array]::Copy($ico, $best.At, $png, 0, $best.Size)
[IO.File]::WriteAllBytes("$stage\icon.png", $png)
npx --yes '@anthropic-ai/mcpb@2.1.2' validate "$stage\manifest.json"
if ($LASTEXITCODE) { throw 'The manifest is not valid.' }
npx --yes '@anthropic-ai/mcpb@2.1.2' pack $stage $out
if ($LASTEXITCODE) { throw 'Packing failed.' }
(Get-FileHash $out -Algorithm SHA256).Hash + '  lyra.mcpb'
