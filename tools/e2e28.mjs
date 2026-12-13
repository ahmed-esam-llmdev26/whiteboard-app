import puppeteer from 'puppeteer-core';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const context = browser.defaultBrowserContext();
await context.overridePermissions('http://localhost:4173', ['clipboard-read', 'clipboard-write']);
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });

await wait(800);

await page.bringToFront();
await page.click('[title="Settings"]');
await wait(250);
const items = await page.$$eval('.wb-popover .wb-menu-item', (els) => els.map((el) => el.textContent.trim()));
const clicked = await page.evaluate(() => {
    const hit = [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.trim() === 'Copy board as image');
    if (!hit) return false;
    hit.click();
    return true;
});
await wait(1200);
const toast = await page.$eval('.wb-toast', (el) => el.textContent).catch(() => '');
const clipboard = await page.evaluate(async () => {
    try {
        const items = await navigator.clipboard.read();
        const types = items.flatMap((item) => item.types);
        let bytes = 0;
        for (const item of items) {
            for (const type of item.types) {
                if (type === 'image/png') {
                    const blob = await item.getType(type);
                    bytes = blob.size;
                }
            }
        }
        return { items: items.length, types, bytes };
    } catch (error) {
        return { error: String(error.message).slice(0, 120) };
    }
});
console.log(JSON.stringify({ logs, items, clicked, toast, clipboard }, null, 2));
await browser.close();
