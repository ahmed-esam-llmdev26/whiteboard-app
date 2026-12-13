import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
const shot = (name) => page.screenshot({ path: '/downloads/' + name });
const counts = () => page.evaluate(() => ({
    ink: window.__wb.doc.objects.filter((o) => o.kind === 'ink').length,
    text: window.__wb.doc.objects.filter((o) => o.kind === 'text').map((o) => o.text),
}));
const selectInk = async () => {
    const point = await page.evaluate(() => {
        const canvas = document.querySelector('.wb-canvas');
        const rect = canvas.getBoundingClientRect();
        const stroke = window.__wb.doc.objects.find((o) => o.id === 'demo-scribble');
        const p = stroke.points[18];
        return { x: Math.round(rect.left + 720 + p.x), y: Math.round(rect.top + 426 + p.y) };
    });
    await page.mouse.click(point.x, point.y);
    await sleep(250);
    return page.evaluate(() => Boolean(document.querySelector('.wb-object-menu')));
};
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await page.evaluate(() => localStorage.removeItem('wb.inkTextNoticeShown'));
await sleep(700);
await page.click('[title="Select (Alt+S)"]');

// 1. no desktop bridge: ink must survive and a message must explain why
const selected = await selectInk();
const before = await counts();
const hasTextButton = await page.evaluate(() => [...document.querySelectorAll('.wb-object-menu button')].some((b) => b.textContent.trim() === 'Text'));
await page.evaluate(() => [...document.querySelectorAll('.wb-object-menu button')].find((b) => b.textContent.trim() === 'Text').click());
await sleep(600);
const failNotice = await page.evaluate(() => document.querySelector('.wb-toast')?.textContent ?? null);
const afterFail = await counts();
await shot('app-ink-text-fail.png');
const noticeFlag = await page.evaluate(() => localStorage.getItem('wb.inkTextNoticeShown'));

// 2. a second failure must not repeat the long explanation
await page.keyboard.press('Escape');
await sleep(150);
await selectInk();
await page.evaluate(() => [...document.querySelectorAll('.wb-object-menu button')].find((b) => b.textContent.trim() === 'Text').click());
await sleep(500);
const secondNotice = await page.evaluate(() => document.querySelector('.wb-toast')?.textContent ?? null);

// 3. with a recogniser that answers, the ink must become text, in one undo step
await page.evaluate(() => { window.wbDesktop = { recognizeInk: async (payload) => ({ ok: true, text: 'Hello board ' + payload.strokes.length }) }; });
await page.keyboard.press('Escape');
await sleep(150);
await selectInk();
await page.evaluate(() => [...document.querySelectorAll('.wb-object-menu button')].find((b) => b.textContent.trim() === 'Text').click());
await sleep(700);
const afterSuccess = await counts();
const textObj = await page.evaluate(() => window.__wb.doc.objects.find((o) => o.kind === 'text' && o.text.startsWith('Hello board')));
await shot('app-ink-text-done.png');
await page.click('[title^="Undo"]');
await sleep(400);
const afterUndo = await counts();

console.log(JSON.stringify({ selected, hasTextButton, before, failNotice, afterFail, noticeFlag, secondNotice, afterSuccess, textObj: textObj ? { x: Math.round(textObj.x), y: Math.round(textObj.y), w: Math.round(textObj.w), text: textObj.text } : null, afterUndo, log }, null, 2));
await browser.close();
