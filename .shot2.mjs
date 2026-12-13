import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1600, height: 1000, deviceScaleFactor: 1 } });
const p = await b.newPage();
await p.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(1500);
await p.screenshot({ path: '/downloads/hero-demo.png' });
console.log('hero ok');
await b.close();
