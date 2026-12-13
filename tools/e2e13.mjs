import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
const shot = (name) => page.screenshot({ path: '/downloads/' + name });
const hidden = () => page.evaluate(() => window.__wb.doc.objects.filter((o) => o.hidden).map((o) => o.kind));
const clickText = async (selector, text) => {
    const ok = await page.evaluate((sel, txt) => {
        const hit = Array.from(document.querySelectorAll(sel)).find((node) => (node.textContent || '').trim() === txt);
        if (hit) { hit.click(); return true; }
        return false;
    }, selector, text);
    await sleep(300);
    return ok;
};
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);

await page.click('[title="Select (Alt+S)"]');
await page.mouse.click(820, 380);
await sleep(250);
const hideNote = await clickText('.wb-object-lock', 'Hide');
await page.mouse.click(1100, 560);
await sleep(250);
const hideShape = await clickText('.wb-object-lock', 'Hide');
await sleep(300);
const afterHiding = await hidden();
await shot('app-reveal-staged.png');

await page.click('[title="Present with progressive reveal"]');
await sleep(500);
const inPresent = await hidden();
await shot('app-reveal-present.png');

await page.keyboard.press('Space');
await sleep(400);
const afterFirst = await hidden();
await shot('app-reveal-step1.png');

await page.keyboard.press('Space');
await sleep(400);
const afterSecond = await hidden();
await shot('app-reveal-step2.png');

const resetClicked = await clickText('.wb-present-hud button', 'Reset');
await sleep(400);
const afterReset = await hidden();
await shot('app-reveal-reset.png');

await page.keyboard.press('Escape');
await sleep(400);
await shot('app-reveal-exit.png');

console.log(JSON.stringify({ hideNote, hideShape, afterHiding, inPresent, afterFirst, afterSecond, resetClicked, afterReset, log }, null, 2));
await browser.close();
