// node build.js : pictures + sound -> out/lyra.mp4 and out/lyra.srt
// Needs ffmpeg and Python with numpy. voice.py must have made the narration first.
const cp = require('child_process');
const fs = require('fs');
const path = require('path');

const at = name => path.join(__dirname, name);
const run = (cmd, args) => cp.execFileSync(cmd, args, { cwd: __dirname, stdio: 'inherit' });
const film = JSON.parse(fs.readFileSync(at('timeline.json'), 'utf8'));

const missing = film.clips.filter(c => !fs.existsSync(at(`voice/${c.id}.mp3`)));
if (missing.length) { console.error('No narration for ' + missing.map(c => c.id).join(', ') + '. Run: python voice.py'); process.exit(1); }

run('python', ['audio.py']);
run(process.execPath, ['render.js', ...process.argv.slice(2)]);

// First measure the loudness, then bring the whole sound to -14 LUFS in one step.
const target = 'loudnorm=I=-14:TP=-1.5:LRA=11';
const report = cp.spawnSync('ffmpeg', ['-hide_banner', '-i', 'mix.wav', '-af', target + ':print_format=json', '-f', 'null', '-'], { cwd: __dirname, encoding: 'utf8' }).stderr;
const m = JSON.parse(report.slice(report.lastIndexOf('{'), report.lastIndexOf('}') + 1));
const loud = `${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:linear=true`;
run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', 'out/parts.txt', '-i', 'mix.wav', '-af', loud, '-ar', '48000',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-map_metadata', '-1', '-t', String(film.total), 'out/lyra.mp4']);

const stamp = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', ',');
fs.writeFileSync(at('out/lyra.srt'), film.cues.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n'));
console.log('Done: out/lyra.mp4 and out/lyra.srt');
