import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
const out = {};

// long note text: must shrink and stay inside the note, not run past its edge
await page.evaluate(() => {
  const now = Date.now();
  const long = 'Photosynthesis happens in two stages: the light reactions capture energy from sunlight and split water, then the Calvin cycle uses that energy to fix carbon dioxide into sugar. Chlorophyll in the chloroplast absorbs red and blue light and reflects green, which is why leaves look green to us.';
  window.__wb.replaceDoc({ id:'n', name:'N', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'},
    objects:[
      { id:'n1', kind:'note', x:-260, y:-120, w:220, h:220, color:'#fff3b8', text: long, createdAt:now },
      { id:'t1', kind:'text', x:40, y:-120, w:360, text:'Chloroplast captures light for photosynthesis', color:'#1b1b1b', fontSize:20, createdAt:now }
    ] });
});
await wait(500);
await page.screenshot({ path: '/downloads/note-wrap.png' });

// find highlight: the matched word should be marked inside the note and the text box
await page.keyboard.down('Control'); await page.keyboard.press('f'); await page.keyboard.up('Control');
await wait(300);
await page.keyboard.type('light');
await wait(500);
out.count = await page.$eval('.wb-find-count', (el) => el.textContent);
await page.screenshot({ path: '/downloads/find-highlight.png' });
// sample pixels inside the note to prove a highlight band was painted
out.pixels = await page.evaluate(() => {
  const canvas = document.querySelector('.wb-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let hits = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 240 && g > 195 && g < 235 && b < 140) hits += 1;
  }
  return { highlightPixels: hits };
});
await page.keyboard.press('Escape');
await wait(300);
out.pixelsAfterClose = await page.evaluate(() => {
  const canvas = document.querySelector('.wb-canvas');
  const ctx = canvas.getContext('2d');
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let hits = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r > 240 && g > 195 && g < 235 && b < 140) hits += 1;
  }
  return { highlightPixels: hits };
});
out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
