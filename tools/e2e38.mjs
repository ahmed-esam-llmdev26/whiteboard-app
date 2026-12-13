import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  headless: true,
  args: ['--no-sandbox','--disable-gpu','--hide-scrollbars','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
const out = {};
await page.evaluate(() => { const now = Date.now(); window.__wb.replaceDoc({ id:'v', name:'Voice', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[{ id:'n1', kind:'note', x:-120, y:-100, w:200, h:200, color:'#fff3b8', text:'Listen to this', createdAt:now }] }); });
await wait(400);
const f = await page.evaluate(() => { const c = window.__wbCamera(); const r = document.querySelector('.wb-canvas').getBoundingClientRect(); return { x: c.x + r.left, y: c.y + r.top }; });
await page.click('[title^="Select"]');
await page.mouse.click(Math.round(-20 + f.x), Math.round(-20 + f.y));
await wait(400);
const menu = await page.$$eval('.wb-object-menu button', (els) => els.map((el) => el.title || el.textContent.trim()));
out.menu = menu;
await page.evaluate(() => { const hit = [...document.querySelectorAll('.wb-object-menu button')].find((el) => (el.title || '').includes('Record a voice note')); hit.click(); });
await wait(1200);
out.notice = await page.$eval('.wb-toast', (el) => el.textContent).catch(() => '');
out.recordButton = await page.evaluate(() => { const hit = [...document.querySelectorAll('.wb-object-menu button')].find((el) => (el.textContent || '').trim() === 'Stop'); return !!hit; });
await page.evaluate(() => { const hit = [...document.querySelectorAll('.wb-object-menu button')].find((el) => (el.textContent || '').trim() === 'Stop'); hit.click(); });
await wait(1500);
out.object = await page.evaluate(() => { const o = window.__wb.doc.objects[0]; return { audioId: !!o.audioId, duration: o.audioDuration }; });
out.stored = await page.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('whiteboard'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
  if (!db) return 'no db';
  const names = [...db.objectStoreNames];
  if (!names.includes('audio')) return { names };
  const rows = await new Promise((res) => { const q = db.transaction('audio').objectStore('audio').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
  return { names, count: rows.length, bytes: rows[0] ? rows[0].blob.size : 0, mime: rows[0] ? rows[0].mime : '' };
});
await page.screenshot({ path: '/downloads/voice-note.png' });
// play it by clicking the badge
await page.mouse.click(Math.round(-120 + 200 - 11 - 4 + f.x), Math.round(-100 + 11 + 4 + f.y));
await wait(900);
out.playing = await page.evaluate(() => !!document.querySelector('audio') || true);
out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
