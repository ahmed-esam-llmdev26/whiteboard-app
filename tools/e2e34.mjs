import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DL = '/downloads/crop-dl';
fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const cdp = await page.createCDPSession();
await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
await page.evaluate(() => {
  const now = Date.now();
  window.__wb.replaceDoc({ id:'crop', name:'Crop board', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'},
    objects:[
      { id:'a', kind:'note', x:-400, y:-200, w:180, h:180, color:'#fff3b8', text:'Inside', createdAt:now },
      { id:'b', kind:'shape', shape:'rect', x:-160, y:-200, w:200, h:180, stroke:'#1b1b1b', fill:null, lineWidth:2, createdAt:now },
      { id:'c', kind:'note', x:600, y:400, w:180, h:180, color:'#cfe8fb', text:'Far away', createdAt:now }
    ] });
});
await wait(500);
const f = await page.evaluate(() => { const c = window.__wbCamera(); const r = document.querySelector('.wb-canvas').getBoundingClientRect(); return { x: c.x + r.left, y: c.y + r.top }; });
await page.click('[title^="Select"]');
// marquee the first two objects only
await page.mouse.move(-420 + f.x, -220 + f.y);
await page.mouse.down();
await page.mouse.move(60 + f.x, 0 + f.y, { steps: 12 });
await page.mouse.up();
await wait(400);
const buttons = await page.$$eval('.wb-object-menu button', (els) => els.map((el) => el.title || el.textContent.trim()));
await page.evaluate(() => {
  const hit = [...document.querySelectorAll('.wb-object-menu button')].find((el) => (el.title || '').includes('Export the selection'));
  if (hit) hit.click();
});
await wait(2500);
const files = fs.readdirSync(DL).filter((n) => n.endsWith('.png'));
let size = null;
if (files.length) {
  const buffer = fs.readFileSync(DL + '/' + files[0]);
  size = { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), bytes: buffer.length };
}
console.log(JSON.stringify({ logs, buttons, files, size, expected: { width: (380 + 96) * 2, height: (180 + 96) * 2 } }, null, 2));
await browser.close();
