import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(800);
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
const rows = await page.evaluate(async () => {
  const db = await new Promise((res) => { const r = indexedDB.open('whiteboard'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
  const all = await new Promise((res) => { const q = db.transaction('boards').objectStore('boards').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
  return all.map((row) => ({ name: row.name, docName: row.doc.name, note: row.doc.objects.map((o) => o.text) }));
});
console.log(JSON.stringify(rows, null, 2));
await browser.close();
