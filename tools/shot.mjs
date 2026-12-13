import puppeteer from 'puppeteer-core';

const url = process.argv[2];
const out = process.argv[3];
const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const logs = [];
page.on('console', (message) => logs.push(message.type() + ': ' + message.text()));
page.on('pageerror', (error) => logs.push('pageerror: ' + error.message));
await page.goto(url, { waitUntil: 'networkidle0' });
await new Promise((resolve) => setTimeout(resolve, 1200));
await page.screenshot({ path: out });
console.log(JSON.stringify({ logs }, null, 2));
await browser.close();
