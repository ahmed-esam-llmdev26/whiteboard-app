import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
await page.evaluate(() => {
  const now = Date.now();
  window.__wb.replaceDoc({ id:'t', name:'T', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'},
    objects:[{ id:'x1', kind:'text', x:-200, y:-70, w:400, text:'Centred caption for the diagram', color:'#1b1b1b', fontSize:24, align:'center', createdAt:now }] });
});
await wait(500);
const f = await page.evaluate(() => { const c = window.__wbCamera(); const r = document.querySelector('.wb-canvas').getBoundingClientRect(); return { x: c.x + r.left, y: c.y + r.top }; });
await page.click('[title^="Select"]');
await page.mouse.click(-200 + 150 + f.x, -70 + 14 + f.y);
await wait(400);
await page.screenshot({ path: '/downloads/text-align-center.png' });
await page.evaluate(() => { const hit = [...document.querySelectorAll('.wb-object-menu button')].find((el) => (el.title || '').startsWith('Align:')); hit.click(); });
await wait(400);
await page.screenshot({ path: '/downloads/text-align-right2.png' });
const align = await page.evaluate(() => window.__wb.doc.objects[0].align);
console.log(JSON.stringify({ align }));
await browser.close();
