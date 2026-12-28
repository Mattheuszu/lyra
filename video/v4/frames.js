// node frames.js 9.62 49 80.6
// Saves single moments of the film as pictures in out/, to look at a change without drawing the whole film.
const fs = require('fs');
const path = require('path');
const { open } = require('./browser.js');

(async () => {
  const out = path.join(__dirname, 'out');
  fs.mkdirSync(out, { recursive: true });
  const { browser, page } = await open(path.join(__dirname, 'film.html'));
  await page.evaluate(() => quality(2));
  for (const t of process.argv.slice(2).map(Number)) {
    await page.evaluate(t => render(t), t);
    await page.screenshot({ path: path.join(out, `frame_${t.toFixed(2)}.png`) });
  }
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
