import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
await page.evaluate(() => {
  const now = Date.now();
  window.__wb.replaceDoc({ id:'a', name:'A', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[{ id:'s1', kind:'shape', shape:'rect', x:60, y:-140, w:240, h:160, stroke:'#1b1b1b', fill:null, lineWidth:2, createdAt:now }] });
});
await wait(500);
await page.click('[title^="Select"]');
await page.mouse.click(900, 366);
await wait(400);
await page.screenshot({ path: '/downloads/dbg-selected.png' });
// try the corner
await page.mouse.move(1020, 446); await wait(100);
await page.mouse.down(); await wait(100);
await page.mouse.move(1060, 470, { steps: 6 }); await wait(100);
await page.mouse.move(1120, 520, { steps: 6 });
await page.mouse.up();
await wait(400);
const afterCorner = await page.evaluate(() => { const o = window.__wb.doc.objects[0]; return { w: o.w, h: o.h, rot: o.rotation }; });
// try the knob
await page.mouse.move(900, 256); await wait(100);
await page.mouse.down(); await wait(100);
await page.mouse.move(940, 300, { steps: 6 });
await page.mouse.move(980, 330, { steps: 6 });
await page.mouse.up();
await wait(400);
const afterKnob = await page.evaluate(() => { const o = window.__wb.doc.objects[0]; return { w: o.w, h: o.h, rot: o.rotation }; });
console.log(JSON.stringify({ afterCorner, afterKnob }));
await browser.close();
