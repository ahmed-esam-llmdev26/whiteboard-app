import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (error) => logs.push('pageerror: ' + error.message));
page.on('console', (message) => { if (message.type() === 'error') logs.push('console: ' + message.text()); });
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 700));

// Select tool, click the demo note, retype its text.
await page.click('[title="Select (Alt+S)"]');
await page.mouse.click(808, 360);
await new Promise((r) => setTimeout(r, 250));
const menuVisible = await page.$('.wb-object-menu') !== null;

await page.mouse.click(808, 360, { clickCount: 2 });
await new Promise((r) => setTimeout(r, 300));
const editor = await page.$('.wb-text-editor');
const hadEditor = editor !== null;
if (editor) {
    await editor.click({ clickCount: 3 });
    await page.keyboard.type('Ink engine shipped');
    await page.keyboard.press('Escape');
}
await new Promise((r) => setTimeout(r, 200));

// Recolour the note.
await page.mouse.click(808, 360);
await new Promise((r) => setTimeout(r, 200));
const swatches = await page.$$('.wb-object-menu .wb-swatch');
if (swatches.length > 4) await swatches[4].click();
await new Promise((r) => setTimeout(r, 300));

// Drag the note to check snapping guides appear.
await page.mouse.move(808, 360);
await page.mouse.down();
await page.mouse.move(880, 400, { steps: 12 });
await page.screenshot({ path: '/downloads/app-snap.png' });
await page.mouse.up();
await new Promise((r) => setTimeout(r, 300));
await page.screenshot({ path: '/downloads/app-objects.png' });
console.log(JSON.stringify({ logs, menuVisible, hadEditor, swatches: swatches.length }, null, 2));
await browser.close();
