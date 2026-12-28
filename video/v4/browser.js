// Opens a page in a browser without a window. Uses LYRA_BROWSER (path to any Chromium browser)
// or the newest headless Chromium that Playwright has installed for this user.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const puppeteer = require('puppeteer-core');

function findBrowser() {
  if (process.env.LYRA_BROWSER) return process.env.LYRA_BROWSER;
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const build = name => Number(name.split('-').pop());
  const found = (fs.existsSync(base) ? fs.readdirSync(base) : [])
    .filter(name => name.startsWith('chromium_headless_shell-'))
    .sort((a, b) => build(b) - build(a))
    .map(name => path.join(base, name, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'))
    .find(file => fs.existsSync(file));
  if (!found) throw new Error('No browser found. Set LYRA_BROWSER to the path of a Chromium browser, or run: npx playwright install chromium-headless-shell');
  return found;
}

const GPU = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];

async function open(file, { width = 1920, height = 1080, scale = 1, args = GPU, log = m => console.log(m) } = {}) {
  const browser = await puppeteer.launch({
    executablePath: findBrowser(),
    headless: 'shell',
    protocolTimeout: 120000,
    args: ['--allow-file-access-from-files', '--hide-scrollbars', '--force-color-profile=srgb', ...args],
  });
  const page = await browser.newPage();
  page.on('pageerror', e => log('PAGE ERROR ' + e.message.slice(0, 1500)));
  page.on('console', m => { if (m.type() === 'error') log('CONSOLE ' + m.text().slice(0, 300)); });
  await page.setViewport({ width, height, deviceScaleFactor: scale });
  await page.goto(pathToFileURL(file).href);
  // A missing font would only change the look of the film, so stop here instead of drawing it with another one.
  const broken = await page.evaluate(() => document.fonts.ready.then(() => [...document.fonts].filter(f => f.status === 'error').map(f => f.family)));
  if (broken.length) {
    await browser.close();
    throw new Error(`Fonts not loaded: ${broken.join(', ')}. Run "npm ci --ignore-scripts" in video/v4. If the files are there, the folder path is too long for Windows: move the repository closer to the drive root.`);
  }
  return { browser, page };
}

module.exports = { open };
