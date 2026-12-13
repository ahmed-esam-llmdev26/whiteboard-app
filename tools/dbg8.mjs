import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
await page.evaluate(() => { const now = Date.now(); window.__wb.replaceDoc({ id:'a', name:'A', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[] }); });
await wait(400);
await page.click('[title="Create"]');
await wait(250);
await page.evaluate(() => [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().startsWith('Shapes')).click());
await wait(350);
const items = await page.$$eval('.wb-shape-item', (els) => els.map((el) => el.title));
const placed = [];
for (const label of ['Ellipse', 'Arrow', 'Hexagon']) {
  if (!(await page.$('.wb-shapes-panel'))) { await page.click('[title="Create"]'); await wait(200); await page.evaluate(() => [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().startsWith('Shapes')).click()); await wait(300); }
  await page.evaluate((wanted) => [...document.querySelectorAll('.wb-shape-item')].find((el) => el.title === wanted).click(), label);
  await wait(400);
  const last = await page.evaluate(() => { const s = window.__wb.doc.objects.slice(-1)[0]; return s && { kind: s.kind, shape: s.shape, w: s.w, h: s.h }; });
  placed.push(label + '->' + JSON.stringify(last));
}
await page.screenshot({ path: '/downloads/audit2-shapes.png' });
console.log(JSON.stringify({ gallery: items.length, items, placed }, null, 1));
await browser.close();
