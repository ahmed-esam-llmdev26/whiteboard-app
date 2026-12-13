import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(800);
const out = {};
const count = () => page.evaluate(() => window.__wb.doc.objects.length);

// one note, then wait so the next save is at least 30s later in version terms
await page.evaluate(() => {
  const now = Date.now() - 120000;
  window.__wb.replaceDoc({ id:'vh', name:'Version board', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[{ id:'a', kind:'note', x:-100, y:-100, w:180, h:180, color:'#fff3b8', text:'First note', createdAt:now }] });
});
await wait(1600);
out.afterFirstSave = await count();
// add a second note, forcing a new updatedAt well past the 30s gap
await page.evaluate(() => {
  const now = Date.now() + 40000;
  window.__wb.doc.updatedAt = now;
  window.__wb.addObject({ id:'b', kind:'note', x:120, y:-100, w:180, h:180, color:'#cfe8fb', text:'Second note', createdAt: now });
});
await wait(1600);
out.afterSecondSave = await count();
// open version history
await page.evaluate(() => { document.querySelector('[title="Settings"]').click(); });
await wait(300);
await page.evaluate(() => [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.trim() === 'Version history').click());
await wait(800);
out.rows = await page.$$eval('.wb-version-row', (els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
await page.screenshot({ path: '/downloads/version-history.png' });
// restore the oldest
const before = await count();
await page.evaluate(() => { const rows = [...document.querySelectorAll('.wb-version-row')]; rows[rows.length - 1].querySelector('button').click(); });
await wait(1200);
out.restore = { before, after: await count(), toast: await page.$eval('.wb-toast', (el) => el.textContent).catch(() => '') };
out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
