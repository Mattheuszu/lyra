# Renders intro.html frame by frame at 60 fps (43 s = 2580 frames) with the Playwright headless shell.
# Audio is added in a separate step (mix.ps1). Output: frames60\f_NNNN.png
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$frames = Join-Path $dir 'frames60v3'
New-Item -ItemType Directory -Force -Path $frames | Out-Null
$exe = Join-Path $env:LOCALAPPDATA 'ms-playwright\chromium_headless_shell-1255\chrome-headless-shell-win64\chrome-headless-shell.exe'
$prof = Join-Path $env:TEMP 'lyra-shell-profile'
$fps = 60
$total = [int][math]::Ceiling(82.7 * $fps)
$base = 'file:///' + ($dir -replace '\\', '/') + '/intro3.html'
$log = Join-Path $dir 'render60v3_log.txt'
$sw = [Diagnostics.Stopwatch]::StartNew()
for ($i = 0; $i -lt $total; $i++) {
  $shot = Join-Path $frames ('f_{0:D4}.png' -f $i)
  if (Test-Path $shot) { continue }
  $t = ($i / $fps).ToString('0.000', [Globalization.CultureInfo]::InvariantCulture)
  $url = $base + '?t=' + $t
  $args2 = @('--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,720', "--user-data-dir=$prof", "--screenshot=$shot", '--virtual-time-budget=2000', $url)
  $p = Start-Process -FilePath $exe -ArgumentList $args2 -PassThru -WindowStyle Hidden
  [void]$p.WaitForExit(60000)
  if (-not (Test-Path $shot)) { "missing frame $i" | Out-File -Append $log }
}
"frames done in " + [math]::Round($sw.Elapsed.TotalSeconds) + ' s' | Out-File -Append $log




