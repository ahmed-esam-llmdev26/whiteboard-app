import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
const cdp = await page.createCDPSession();
await page.evaluate(() => { const now = Date.now(); window.__wb.replaceDoc({ id:'a', name:'A', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[{ id:'s1', kind:'shape', shape:'rect', x:60, y:-140, w:240, h:160, stroke:'#1b1b1b', fill:null, lineWidth:2, createdAt:now }] }); });
await wait(500);
const cam = await page.evaluate(() => window.__wbCamera());
await page.click('[title^="Select"]');
await page.mouse.click(60 + 120 + cam.x, -140 + 80 + cam.y);
await wait(400);
const corner = [60 + 240 + cam.x, -140 + 160 + cam.y];
const send = (type, x, y, extra = {}) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
// pen-typed drag on the corner
await send('mousePressed', corner[0], corner[1], { pointerType: 'pen', force: 0.5 });
for (let i = 1; i <= 8; i += 1) await send('mouseMoved', corner[0] + i * 12, corner[1] + i * 8, { pointerType: 'pen', force: 0.5 });
await send('mouseReleased', corner[0] + 96, corner[1] + 64, { pointerType: 'pen', force: 0.5 });
await wait(400);
const afterPen = await page.evaluate(() => { const o = window.__wb.doc.objects[0]; return { w: o.w, h: o.h }; });
// dblclick via dispatched event
const dbl = await page.evaluate(() => {
  const canvas = document.querySelector('.wb-canvas');
  const r = canvas.getBoundingClientRect();
  const x = 60 + 40 + window.__wbCamera().x - r.left;
  const y = -140 + 40 + window.__wbCamera().y - r.top;
  canvas.dispatchEvent(new MouseEvent('dblclick', { clientX: x + r.left, clientY: y + r.top, bubbles: true }));
  return true;
});
await wait(400);
const editor = await page.$('.wb-text-editor');
console.log(JSON.stringify({ cam, corner, afterPen, editorOpen: !!editor }));
await browser.close();
