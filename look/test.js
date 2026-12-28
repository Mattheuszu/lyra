// node look/test.js : draws all 56 moods and checks the fallback without WebGL.
// Needs a graphics card and "npm ci --ignore-scripts" in video/v4. Add a file name to save the moods as one picture.
const path = require('path');
const { open } = require('../video/v4/browser.js');

const demo = path.join(__dirname, 'demo.html');
let failed = 0;
const check = (name, ok, value = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, value); };

(async () => {
  let log = [];
  const size = { width: 360, height: 400, log: m => log.push(m) };
  let { browser, page } = await open(demo, size);
  check('the 3D drawing starts', await page.evaluate(() => !!document.querySelector('.portrait.is3d .lyra3d')));

  const result = await page.evaluate(() => {
    const small = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const gl = document.querySelector('.lyra3d');
    const all = document.createElement('canvas');
    small.canvas.width = 160; small.canvas.height = 125;
    all.width = 7 * 160; all.height = 8 * 125;
    const sheet = all.getContext('2d');
    const seen = new Set();
    let errors = 0, empty = 0;
    EYES.forEach((eye, y) => MOUTHS.forEach((mouth, x) => {
      lyraPortrait.set(`mood: ${eye} · ${mouth} · bob`);
      lyraPortrait.frame(6);
      if (gl.getContext('webgl2').getError()) errors++;
      small.fillStyle = '#170f2a';
      small.fillRect(0, 0, 160, 125);
      small.drawImage(gl, 0, 0, 160, 125);
      const p = small.getImageData(0, 0, 160, 125).data;
      let sum = 0, red = 0;
      for (let i = 0; i < p.length; i += 4) { sum = (sum * 31 + p[i] * 7 + p[i + 1] * 3 + p[i + 2]) >>> 0; if (p[i] > 150) red++; }
      if (red < 500) empty++;
      seen.add(sum);
      sheet.drawImage(small.canvas, x * 160, y * 125);
    }));
    return { count: EYES.length * MOUTHS.length, errors, empty, different: seen.size, picture: all.toDataURL('image/png') };
  });
  check('all moods are drawn', result.count === 56 && !result.empty, `${result.count - result.empty} of ${result.count}`);
  check('every mood looks different', result.different === result.count, `${result.different} of ${result.count}`);
  check('no graphics errors', result.errors === 0, result.errors);
  if (process.argv[2]) require('fs').writeFileSync(process.argv[2], Buffer.from(result.picture.split(',')[1], 'base64'));

  await page.evaluate(() => document.querySelector('.lyra3d').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await new Promise(r => setTimeout(r, 300));
  check('the flat drawing returns when the graphics card stops', await page.evaluate(() => !document.querySelector('.lyra3d') && getComputedStyle(document.querySelector('.orb-svg')).display !== 'none'));
  check('no messages from the page', log.length === 0, log.join(' | '));
  await browser.close();

  log = [];
  ({ browser, page } = await open(demo, { ...size, args: ['--disable-gpu', '--disable-3d-apis'] }));
  check('the flat drawing stays without WebGL', await page.evaluate(() => !document.querySelector('.lyra3d') && getComputedStyle(document.querySelector('.orb-svg')).display !== 'none'));
  check('no page errors without WebGL', !log.some(m => m.startsWith('PAGE ERROR')), log.join(' | '));
  await browser.close();
  process.exitCode = failed ? 1 : 0;
})().catch(e => { console.error(e.message); process.exit(1); });
