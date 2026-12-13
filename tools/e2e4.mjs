import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (error) => logs.push('pageerror: ' + error.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 700));
await page.click('[title="Select (Alt+S)"]');
await page.mouse.click(808, 360, { clickCount: 2 });
await new Promise((r) => setTimeout(r, 300));
const editor = await page.$('.wb-text-editor');
if (editor) { await editor.click({ clickCount: 3 }); await page.keyboard.type('Ink engine shipped'); await page.keyboard.press('Escape'); }
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: '/downloads/app-edit.png' });
console.log(JSON.stringify({ logs, hadEditor: editor !== null }, null, 2));
await browser.close();
