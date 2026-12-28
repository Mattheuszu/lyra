// node render.js [browsers] [supersample]
// Draws every picture of the film at 60 fps. Several browsers work at once, and each writes one part.
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { open } = require('./browser.js');

const FPS = 60;
const OUT = path.join(__dirname, 'out');
const browsers = Number(process.argv[2]) || 5;
const supersample = Number(process.argv[3]) || 2;
const total = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeline.json'), 'utf8')).total;
const frames = Math.ceil(total * FPS);
const started = Date.now();
const seconds = () => ((Date.now() - started) / 1000).toFixed(0) + ' s';
let done = 0;

async function part(k) {
  const from = Math.floor(frames * k / browsers), to = Math.floor(frames * (k + 1) / browsers);
  const { browser, page } = await open(path.join(__dirname, 'film.html'));
  await page.evaluate(q => quality(q), supersample);
  const cdp = await page.createCDPSession();
  const ff = cp.spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '9', '-pix_fmt', 'yuv444p', path.join(OUT, `part${k}.mkv`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((ok, no) => { ff.on('error', no); ff.on('close', code => code ? no(new Error('ffmpeg stopped with code ' + code)) : ok()); });
  for (let i = from; i < to; i++) {
    await page.evaluate(t => render(t), i / FPS);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
    if (!ff.stdin.write(Buffer.from(shot.data, 'base64'))) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), closed]);
    if (++done % 600 === 0) console.log(done, 'of', frames, seconds());
  }
  ff.stdin.end();
  await closed;
  await browser.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const parts = [...Array(browsers).keys()];
  await Promise.all(parts.map(part));
  fs.writeFileSync(path.join(OUT, 'parts.txt'), parts.map(k => `file part${k}.mkv\n`).join(''));
  console.log('pictures', frames, 'in', seconds());
})().catch(e => { console.error(e.message); process.exit(1); });
