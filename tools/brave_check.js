// Checks that Brave can be driven by puppeteer-core. Uses a fresh temporary profile and a local test page.
const puppeteer = require('puppeteer-core');
const os = require('os');
const path = require('path');

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    headless: true,
    userDataDir: path.join(os.tmpdir(), 'lyra-brave-check'),
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const page = await browser.newPage();
  await page.setContent('<title>Lyra check</title><h1 id="x">Brave is working</h1>');
  const text = await page.$eval('#x', el => el.textContent);
  const version = await browser.version();
  console.log('version:', version);
  console.log('page text:', text);
  await browser.close();
})().catch(err => { console.error('FAILED:', err.message); process.exit(1); });
