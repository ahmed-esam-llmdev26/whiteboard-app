import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => {
  // speed up the 1s timer so a countdown can be watched in a test
  const original = window.setInterval;
  window.setInterval = (fn, ms, ...rest) => original(fn, ms === 1000 ? 8 : ms, ...rest);
  // spy on the chime
  const RealContext = window.AudioContext;
  window.__chimes = 0;
  window.AudioContext = class extends RealContext {
    createOscillator() { window.__chimes += 1; return super.createOscillator(); }
  };
});
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
const out = {};

// ---- item 3: chime + big countdown
await page.evaluate(() => { const now = Date.now(); window.__wb.replaceDoc({ id:'t3', name:'Timer', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[{ id:'n', kind:'note', x:-100, y:-80, w:180, h:180, color:'#fff3b8', text:'Question 1', createdAt:now }] }); });
await wait(400);
await page.evaluate(() => document.querySelector('[title^="Count down from 1 min"]').click());
await wait(300);
out.clockAfterPreset = await page.$eval('.wb-timer-clock', (el) => el.textContent);
out.bigBeforePresent = (await page.$('.wb-timer-big')) !== null;
await page.evaluate(() => document.querySelector('[title="Present with progressive reveal"]').click());
await wait(400);
out.bigInPresent = await page.$('.wb-timer-big') ? await page.$eval('.wb-timer-big', (el) => ({ text: el.textContent, fontSize: getComputedStyle(el).fontSize })) : null;
await page.evaluate(() => document.querySelector('[title="Start timer"]').click());
await wait(2500);
out.clockRunning = await page.$eval('.wb-timer-clock', (el) => el.textContent);
out.chimes = await page.evaluate(() => window.__chimes);
out.doneClass = await page.$eval('.wb-timer-big', (el) => el.className).catch(() => '');
await page.screenshot({ path: '/downloads/timer-big.png' });
await page.keyboard.press('Escape');
await wait(300);

// ---- item 4: align and distribute
await page.evaluate(() => {
  const now = Date.now();
  window.__wb.replaceDoc({ id:'a4', name:'Align', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[
    { id:'n1', kind:'note', x:-380, y:-160, w:160, h:160, color:'#fff3b8', text:'One', createdAt:now },
    { id:'n2', kind:'note', x:-60, y:-60, w:160, h:160, color:'#cfe8fb', text:'Two', createdAt:now },
    { id:'n3', kind:'note', x:220, y:60, w:160, h:160, color:'#d8f0d0', text:'Three', createdAt:now }
  ] });
});
await wait(400);
const f = await page.evaluate(() => { const c = window.__wbCamera(); const r = document.querySelector('.wb-canvas').getBoundingClientRect(); return { x: c.x + r.left, y: c.y + r.top }; });
await page.click('[title^="Select"]');
await page.mouse.move(-400 + f.x, -180 + f.y);
await page.mouse.down();
await page.mouse.move(400 + f.x, 240 + f.y, { steps: 14 });
await page.mouse.up();
await wait(400);
out.multiMenu = await page.$$eval('.wb-object-menu button', (els) => els.map((el) => el.title));
const read = () => page.evaluate(() => window.__wb.doc.objects.map((o) => ({ id: o.id, x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.w) })));
await page.evaluate(() => [...document.querySelectorAll('.wb-object-menu button')].find((el) => el.title === 'Align left').click());
await wait(400);
out.alignedLeft = await read();
await page.evaluate(() => [...document.querySelectorAll('.wb-object-menu button')].find((el) => el.title === 'Distribute vertically').click());
await wait(400);
out.distributed = await read();
await page.screenshot({ path: '/downloads/align-distribute.png' });
out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
