import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
const shot = (name) => page.screenshot({ path: '/downloads/' + name });
const state = () => page.evaluate(() => (window.__wb ? window.__wb.doc.objects.map((o) => ({ kind: o.kind, id: o.id.slice(0, 4), x: Math.round(o.x), y: Math.round(o.y), w: o.w ? Math.round(o.w) : undefined, h: o.h ? Math.round(o.h) : undefined, size: o.size, locked: Boolean(o.locked) })) : 'no store'));
const clickText = async (selector, text) => {
    const ok = await page.evaluate((sel, txt) => {
        const hit = Array.from(document.querySelectorAll(sel)).find((node) => (node.textContent || '').trim().includes(txt));
        if (hit) { hit.click(); return true; }
        return false;
    }, selector, text);
    await sleep(300);
    return ok;
};

await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);
const before = await state();

await page.click('[title="Select (Alt+S)"]');
await sleep(150);
await page.mouse.click(820, 380);
await sleep(300);
const lockedClick = await clickText('.wb-object-lock', 'Lock');
await sleep(300);
const afterLock = await state();
await shot('app-lock-locked.png');

// drag the locked note: nothing may move
await page.mouse.move(820, 380);
await page.mouse.down();
await page.mouse.move(1000, 560, { steps: 12 });
await page.mouse.up();
await sleep(300);
const afterLockedDrag = await state();
await shot('app-lock-drag.png');

// unlock, then the same drag moves it
const unlockClick = await clickText('.wb-object-lock', 'Unlock');
await sleep(300);
await page.mouse.move(820, 380);
await page.mouse.down();
await page.mouse.move(1000, 560, { steps: 12 });
await page.mouse.up();
await sleep(300);
const afterUnlockedDrag = await state();
await shot('app-unlock-drag.png');

const rightClick = (x, y) => page.evaluate((px, py) => {
    const canvas = document.querySelector('.wb-canvas');
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: rect.left + px, clientY: rect.top + py, button: 2 }));
}, x, y);

// right-click menu on the moved note (now at 220,0 board -> 940..1140, 474..674 screen)
await rightClick(1000, 560);
await sleep(300);
const contextItems = await page.evaluate(() => Array.from(document.querySelectorAll('.wb-context button')).map((b) => b.textContent));
await shot('app-context-object.png');
await clickText('.wb-context button', 'Lock');
await sleep(300);
const lockedAgain = await state();

// right-click empty canvas while something is locked offers Unlock all
await rightClick(300, 760);
await sleep(300);
const emptyItems = await page.evaluate(() => Array.from(document.querySelectorAll('.wb-context button')).map((b) => b.textContent));
await shot('app-context-empty.png');
await clickText('.wb-context button', 'Unlock all');
await sleep(300);
const afterUnlockAll = await state();

// a locked object survives Delete
await page.mouse.click(1000, 560);
await sleep(250);
await clickText('.wb-object-lock', 'Lock');
await sleep(300);
await page.keyboard.press('Delete');
await sleep(300);
const afterDeleteLocked = await state();
await shot('app-lock-delete.png');

console.log(JSON.stringify({ before, afterLock, afterLockedDrag, afterUnlockedDrag, lockedClick, unlockClick, contextItems, lockedAgain, emptyItems, afterUnlockAll, afterDeleteLocked, log }, null, 2));
await browser.close();
