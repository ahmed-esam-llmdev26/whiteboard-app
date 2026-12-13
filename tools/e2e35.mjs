import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
const out = {};
await page.evaluate(() => {
  const now = Date.now();
  window.__wb.replaceDoc({ id:'steps', name:'Steps', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[] });
});
await wait(400);
const addStep = async () => {
  await page.keyboard.press('Escape');
  const open = await page.$('.wb-create');
  if (!open) await page.evaluate(() => { const rail = [...document.querySelectorAll('.wb-rail-btn')]; (rail.find((el) => (el.getAttribute('title')||'').toLowerCase().includes('create')) || rail[rail.length-1]).click(); });
  await wait(300);
  await page.evaluate(() => [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().endsWith('Steps'))?.click());
  await wait(400);
};
for (let i = 0; i < 3; i += 1) await addStep();
out.badges = await page.evaluate(() => window.__wb.doc.objects.filter((o) => o.kind === 'badge').length);
// move the third badge to the top-left: it should become number 1
await page.evaluate(() => {
  const badge = window.__wb.doc.objects.filter((o) => o.kind === 'badge')[2];
  window.__wb.updateObject(badge.id, { x: -400, y: -300 });
});
await wait(500);
await page.screenshot({ path: '/downloads/step-badges.png' });
// read the numbers off the canvas by counting distinct digit glyph areas is brittle; instead read the SVG export, which carries the computed numbers
const svg = await page.evaluate(async () => {
  const { boardSvg } = await import('/assets/index.js').catch(() => ({ boardSvg: null }));
  return null;
});
out.svgSkipped = svg === null;
out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
