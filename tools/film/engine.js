// Page engine: opens the Stakeholder Day site from a local server, swaps in local fonts,
// blocks network extras the film does not need, enters floor 5 and switches to virtual time.
const { chromium } = require('playwright');
const path = require('path');
const fonts = require('./fonts');
const SITE = process.env.SITE || 'http://localhost:8811/stakeholder.html';

async function open({ w = 1920, h = 1080, dpr = 1, intro = false, log = true } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  if (log) { page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 300))); page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/ERR_|Failed to load resource|maplibre/.test(t)) console.log('CONSOLE', t.slice(0, 240)); }); }
  await fonts.install(page);
  // the landing page's hero video/mascots and the outdoor map are not filmed
  await page.route(/stakeholder_hero_mascots\.js|stakeholder_hero.*\.mp4|unpkg\.com|cdnjs\.cloudflare\.com|openfreemap|tiles\./, r => r.abort());
  await page.addInitScript({ path: path.join(__dirname, 'vt.js') });
  await page.addInitScript(() => { window.F5_LW = [160.47377951579574, 165.52284036532336]; });   // background walkers keep the timing of the parts already filmed
  await page.goto(SITE, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.MWA_FLOOR5, null, { timeout: 180000 });
  await page.evaluate(() => { try { localStorage.setItem('f5music', '0'); } catch (e) {} const l = document.querySelector('.landing'); if (l) l.style.display = 'none'; window.MWA_FLOOR5.play({ at: 0 }); });
  await page.waitForFunction(() => window.__f5 && window.__f5.camera && window.__f5.ctx, null, { timeout: 180000 });
  if (!intro) {
    await page.evaluate(() => { const s = window.__f5; s.xHolding = false; s.xDone = true; s.intro = 1e3; });
    await page.waitForFunction(() => !window.__f5.introOn, null, { timeout: 180000 });
  }
  // let real people/textures finish loading in real time before freezing the clock
  await page.waitForFunction(() => { const s = window.__f5; return s && (s.realReady === undefined || s.realReady); }, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(+process.env.SETTLE || 15000);
  await page.evaluate(() => window.__vt.manual());
  return { browser, page };
}
module.exports = { open };
