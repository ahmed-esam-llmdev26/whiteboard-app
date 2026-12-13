import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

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
const out = {};

// ---------- 1. note grids
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
const notes = () => page.evaluate(() => window.__wb.doc.objects.filter((o) => o.kind === 'note').length);
for (const label of ['5 × 5', '6 × 6']) {
    await page.evaluate(() => { const now = Date.now(); window.__wb.replaceDoc({ id: 'g', name: 'G', createdAt: now, updatedAt: now, background: { kind: 'dot', color: '#fff' }, objects: [] }); });
    await wait(300);
    await page.keyboard.press('Escape');
    if (!(await page.$('.wb-create'))) await page.click('[title="Create"]');
    await wait(200);
    await page.evaluate(() => [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().startsWith('Notes')).click());
    await wait(300);
    const offered = await page.$$eval('.wb-notes-grid', (els) => els.map((el) => el.textContent.trim()));
    await page.evaluate((wanted) => [...document.querySelectorAll('.wb-notes-grid')].find((el) => el.textContent.trim() === wanted).click(), label);
    await wait(500);
    out['grid' + label.replace(/\s/g, '')] = { offered, placed: await notes() };
    if (label === '6 × 6') await page.screenshot({ path: '/downloads/grid-6x6.png' });
}

// ---------- 2. paste image and paste text
await page.evaluate(() => { const now = Date.now(); window.__wb.replaceDoc({ id: 'p', name: 'P', createdAt: now, updatedAt: now, background: { kind: 'dot', color: '#fff' }, objects: [] }); });
await wait(300);
const png = fs.readFileSync('/downloads/shape-drag-result.png').toString('base64');
const pasted = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const file = new File([bytes], 'clip.png', { type: 'image/png' });
    const data = new DataTransfer();
    data.items.add(file);
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
    await new Promise((r) => setTimeout(r, 900));
    return window.__wb.doc.objects.map((o) => ({ kind: o.kind, w: Math.round(o.w || 0), h: Math.round(o.h || 0) }));
}, png);
out.pasteImage = pasted;

const pastedText = await page.evaluate(async () => {
    const data = new DataTransfer();
    data.setData('text/plain', 'Pasted from a lesson plan');
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
    return window.__wb.doc.objects.filter((o) => o.kind === 'text').map((o) => o.text);
});
out.pasteText = pastedText;

// typing into the title input must not create objects
const beforeTitle = await page.evaluate(() => window.__wb.doc.objects.length);
await page.click('.wb-title-input').catch(() => {});
await page.keyboard.type('xyz');
const afterTitle = await page.evaluate(() => window.__wb.doc.objects.length);
out.pasteInField = { before: beforeTitle, after: afterTitle };

// ---------- 3. gallery search and sort
try {
    await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' });
    await wait(700);
    const createBoard = async (name) => {
        await page.evaluate(() => document.querySelector('.wb-new-tile')?.click());
        await wait(1000);
        await page.evaluate(() => document.querySelector('[title="All whiteboards"]')?.click());
        await wait(800);
        // rename the newest tile (first in the grid after the create tile)
        const index = 0;
        await page.evaluate((i) => document.querySelectorAll('.wb-tile-menu .wb-icon-btn')[i]?.click(), index);
        await wait(250);
        await page.evaluate(() => [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.trim() === 'Rename')?.click());
        await wait(300);
        await page.click('.wb-tile .wb-title-input', { clickCount: 3 });
        await page.keyboard.type(name);
        await page.keyboard.press('Enter');
        await wait(500);
    };
    await createBoard('Algebra lesson');
    await createBoard('Physics recap');
    const names = () => page.$$eval('.wb-tile-name', (els) => els.map((el) => el.textContent));
    out.galleryTiles = await names();
    const search = async (text) => {
        await page.click('.wb-gallery-search');
        await page.keyboard.down('Control');
        await page.keyboard.press('a');
        await page.keyboard.up('Control');
        await page.keyboard.press('Backspace');
        if (text) await page.keyboard.type(text);
        await wait(400);
        return names();
    };
    out.searchPhys = await search('phys');
    out.searchNone = await search('zzz');
    out.emptyMessage = await page.$eval('.wb-gallery-empty', (el) => el.textContent).catch(() => '');
    out.searchClear = await search('');
    const before = await names();
    await page.click('.wb-sort-btn');
    await wait(400);
    out.sort = { before, after: await names(), label: await page.$eval('.wb-sort-btn', (el) => el.textContent) };
    await page.screenshot({ path: '/downloads/gallery-search.png' });
} catch (error) {
    out.galleryError = String(error.message).slice(0, 200);
}

out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
