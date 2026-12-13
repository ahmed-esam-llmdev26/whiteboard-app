import puppeteer from 'puppeteer-core';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
const openCreate = async () => {
    const open = await page.$('.wb-create');
    if (open) return;
    await page.evaluate(() => {
        const rail = [...document.querySelectorAll('.wb-rail-btn')];
        const button = rail.find((el) => (el.getAttribute('title') || '').toLowerCase().includes('create')) || rail[rail.length - 1];
        if (button) button.click();
    });
    await wait(300);
};
const openTemplates = async () => {
    await openCreate();
    await page.evaluate(() => [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().startsWith('Templates'))?.click());
    await wait(400);
};

const out = {};

// ---------- custom templates
const seedBoard = (text) => page.evaluate((value) => {
    const now = Date.now();
    window.__wb.replaceDoc({
        id: 'tpl-' + now, name: 'Lesson board', createdAt: now, updatedAt: now,
        background: { kind: 'grid', color: '#ffffff' },
        objects: [
            { id: 'n1', kind: 'note', x: -200, y: -100, w: 180, h: 180, color: '#fff3b8', text: value, createdAt: now },
            { id: 's1', kind: 'shape', shape: 'rect', x: 20, y: -100, w: 200, h: 180, stroke: '#1b1b1b', fill: null, lineWidth: 2, createdAt: now },
        ],
    });
}, text);

await seedBoard('Warm up question');
await wait(500);
await openTemplates();
const saveButtonBefore = await page.$eval('.wb-template-save button', (el) => el.disabled);
await page.click('.wb-template-input');
await page.keyboard.type('My lesson frame');
await wait(200);
const saveButtonAfter = await page.$eval('.wb-template-save button', (el) => el.disabled);
await page.evaluate(() => document.querySelector('.wb-template-save button').click());
await wait(900);
const cards = await page.$$eval('.wb-template-card-custom .wb-template-name', (els) => els.map((el) => el.textContent));
out.templateSave = { disabledBeforeName: saveButtonBefore, disabledAfterName: saveButtonAfter, cards };
console.log('AFTER SAVE ' + JSON.stringify(out.templateSave));
console.log('DB ' + JSON.stringify(await page.evaluate(async () => { const db = await new Promise((res) => { const r = indexedDB.open('whiteboard'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }); if (!db) return 'no db'; const names = [...db.objectStoreNames]; if (!names.includes('templates')) return { names }; const rows = await new Promise((res) => { const q = db.transaction('templates').objectStore('templates').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); }); return { names, count: rows.length, names2: rows.map((r) => r.name) }; })));

// insert the custom template into an empty board
await page.evaluate(() => document.querySelector('.wb-modal .wb-icon-btn')?.click());
await wait(400);
await page.evaluate(() => { const now = Date.now(); window.__wb.replaceDoc({ id: 'empty', name: 'Empty', createdAt: now, updatedAt: now, background: { kind: 'dot', color: '#fff' }, objects: [] }); });
await wait(400);
await page.keyboard.press('Escape');
console.log('STATE ' + JSON.stringify(await page.evaluate(() => ({ rail: !!document.querySelector('[title="Create"]'), stage: !!document.querySelector('.wb-stage'), gallery: !!document.querySelector('.wb-gallery'), text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 120) }))));
await openTemplates();
console.log('PANEL ' + JSON.stringify(await page.evaluate(() => ({ custom: document.querySelectorAll('.wb-template-card-custom').length, modal: !!document.querySelector('.wb-modal') }))));
await page.evaluate(() => document.querySelector('.wb-template-card-custom .wb-template-open').click());
await wait(600);
out.customInsert = await page.evaluate(() => window.__wb.doc.objects.map((o) => ({ kind: o.kind, text: o.text || '' })));
await page.screenshot({ path: '/downloads/custom-template.png' });

// delete it
try {
console.log('AFTER INSERT ' + JSON.stringify({ logs, state: await page.evaluate(() => ({ rail: !!document.querySelector('[title="Create"]'), stage: !!document.querySelector('.wb-stage'), text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 100) })) }));
await page.evaluate(() => document.querySelector('.wb-modal .wb-icon-btn')?.click());
await wait(300);
await openTemplates();
const beforeDelete = await page.$$eval('.wb-template-card-custom', (els) => els.length);
await page.evaluate(() => document.querySelector('.wb-template-delete').click());
await wait(700);
const afterDelete = await page.$$eval('.wb-template-card-custom', (els) => els.length);
out.templateDelete = { beforeDelete, afterDelete };
} catch (error) { out.deleteError = String(error.message).slice(0, 160); console.log('DEL ERR ' + out.deleteError); }

// ---------- find on the board
await page.keyboard.press('Escape');
await page.evaluate(() => {
    const now = Date.now();
    window.__wb.replaceDoc({
        id: 'find', name: 'Find', createdAt: now, updatedAt: now, background: { kind: 'dot', color: '#fff' },
        objects: [
            { id: 'a', kind: 'note', x: -900, y: -400, w: 180, h: 180, color: '#fff3b8', text: 'Mitochondria is the powerhouse', createdAt: now },
            { id: 'b', kind: 'text', x: 800, y: 500, w: 320, text: 'Chloroplast captures light', color: '#1b1b1b', fontSize: 20, createdAt: now },
            { id: 'c', kind: 'note', x: 0, y: 0, w: 180, h: 180, color: '#cfe8fb', text: 'Nothing to see here', createdAt: now },
        ],
    });
});
await wait(400);
await page.keyboard.down('Control');
await page.keyboard.press('f');
await page.keyboard.up('Control');
await wait(300);
out.findBarOpen = (await page.$('.wb-find')) !== null;
await page.keyboard.type('light');
await wait(400);
out.findCount = await page.$eval('.wb-find-count', (el) => el.textContent);
const cameraAfterType = await page.evaluate(() => window.__wbCamera());
await page.keyboard.press('Enter');
await wait(400);
const first = { camera: await page.evaluate(() => window.__wbCamera()), selected: await page.evaluate(() => window.__wbSelected ? window.__wbSelected() : null) };
out.findFirst = first;
await page.screenshot({ path: '/downloads/find-bar.png' });
await page.keyboard.press('Enter');
await wait(400);
out.findSecond = { camera: await page.evaluate(() => window.__wbCamera()) };
out.cameraMoved = Math.abs(cameraAfterType.x - out.findFirst.camera.x) > 50;
await page.keyboard.type('zzz');
await wait(300);
out.findNone = await page.$eval('.wb-find-count', (el) => el.textContent);
await page.keyboard.press('Escape');
await wait(200);
out.findClosed = (await page.$('.wb-find')) === null;

out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
