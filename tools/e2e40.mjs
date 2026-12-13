import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(800);
const out = {};
// two named boards saved through the app
const makeBoard = async (name, text) => {
  await page.evaluate(({ boardName, noteText }) => {
    const now = Date.now();
    window.__wb.replaceDoc({ id: 'pack-' + boardName, name: boardName, createdAt: now, updatedAt: now, background: { kind: 'dot', color: '#fff' },
      objects: [{ id: 'n-' + boardName, kind: 'note', x: -100, y: -80, w: 200, h: 200, color: '#fff3b8', text: noteText, createdAt: now }] });
  }, { boardName: name, noteText: text });
  await wait(1500);
};
await makeBoard('Lesson 1 intro', 'Intro note');
await makeBoard('Lesson 2 practice', 'Practice note');
out.boards = await page.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('whiteboard'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
  const rows = await new Promise((res) => { const q = db.transaction('boards').objectStore('boards').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
  return rows.map((row) => row.name);
});
// open the lesson packs panel and build a pack
await page.evaluate(() => document.querySelector('[title="Settings"]').click());
await wait(300);
await page.evaluate(() => [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.trim() === 'Lesson packs').click());
await wait(600);
out.panelOpen = (await page.$('.wb-packs')) !== null;
const boxes = await page.$$('.wb-pack-board input');
out.checkboxCount = boxes.length;
for (const box of boxes.slice(0, 2)) await box.click();
await page.click('.wb-packs .wb-template-input');
await page.keyboard.type('Photosynthesis lesson');
await wait(200);
await page.evaluate(() => document.querySelector('.wb-packs .wb-template-save button').click());
await wait(800);
out.packs = await page.$$eval('.wb-pack-row', (els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
await page.screenshot({ path: '/downloads/lesson-pack.png' });
// present it
await page.evaluate(() => document.querySelector('.wb-pack-row .wb-tour-btn').click());
await wait(1200);
out.run1 = { bar: await page.$eval('.wb-pack-run', (el) => el.textContent.replace(/\s+/g, ' ').trim()).catch(() => ''), board: await page.evaluate(() => window.__wb.doc.name) };
await page.evaluate(() => [...document.querySelectorAll('.wb-pack-run button')].find((el) => el.textContent.includes('Next')).click());
await wait(1200);
out.run2 = { bar: await page.$eval('.wb-pack-run', (el) => el.textContent.replace(/\s+/g, ' ').trim()).catch(() => ''), board: await page.evaluate(() => window.__wb.doc.name) };
await page.screenshot({ path: '/downloads/lesson-pack-run.png' });
await page.evaluate(() => [...document.querySelectorAll('.wb-pack-run button')].find((el) => el.textContent.includes('Exit')).click());
await wait(600);
out.afterExit = (await page.$('.wb-pack-run')) === null;
out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
