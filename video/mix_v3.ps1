# Mixes frames60v3 with the timed narration (voice2) and the music, using the scene start times from timeline.json.
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ffmpeg = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe'
$tl = Get-Content (Join-Path $dir 'timeline.json') -Raw -Encoding utf8 | ConvertFrom-Json
$v = Join-Path $dir 'frames60v3\f_%04d.png'
$out = Join-Path $dir 'LyraIntro_v3_60fps.mp4'
$args2 = @('-y', '-framerate', '60', '-i', $v)
$ids = @()
foreach ($s in $tl.scenes) { $args2 += @('-i', (Join-Path $dir ('voice2\' + $s.id + '.mp3'))); $ids += $s.id }
$args2 += @('-i', (Join-Path $dir 'music.wav'))
$parts = @()
$labels = @()
$idx = 1
foreach ($s in $tl.scenes) {
  $ms = [int][math]::Round($s.audio_start * 1000)
  $parts += "[$idx`:a]adelay=$ms|$ms,aformat=sample_rates=44100:channel_layouts=stereo[a$idx]"
  $labels += "[a$idx]"
  $idx++
}
$parts += "[$idx`:a]volume=0.2,aformat=sample_rates=44100:channel_layouts=stereo[m]"
$labels += "[m]"
$n = $labels.Count
$total = [double]$tl.total
$parts += (($labels -join '') + "amix=inputs=$n`:duration=longest:normalize=0,afade=t=out:st=$($total - 3):d=3[aout]")
$filter = $parts -join ';'
$args2 += @('-filter_complex', $filter, '-map', '0:v', '-map', '[aout]', '-t', "$total", '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '60', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', $out)
& $ffmpeg @args2 2>&1 | Select-Object -Last 2
if (Test-Path $out) { 'LyraIntro_v3_60fps.mp4: ' + (Get-Item $out).Length + ' bytes' } else { 'encode failed' }
