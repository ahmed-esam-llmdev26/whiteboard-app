import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);

const stroke = async (points) => {
    await page.mouse.move(points[0][0], points[0][1]);
    await page.mouse.down();
    for (const [x, y] of points.slice(1)) await page.mouse.move(x, y, { steps: 3 });
    await page.mouse.up();
    await sleep(200);
};
const alt = async (key) => { await page.keyboard.down('Alt'); await page.keyboard.press(key); await page.keyboard.up('Alt'); };

// rough circle, hand wobble included
const circle = [];
for (let i = 0; i <= 44; i += 1) {
    const angle = (i / 44) * Math.PI * 2;
    const wobble = 1 + Math.sin(i * 0.9) * 0.04;
    circle.push([1150 + Math.cos(angle) * 110 * wobble, 170 + Math.sin(angle) * 72 * wobble]);
}
await stroke(circle);
await alt('b');
await sleep(400);
await page.screenshot({ path: '/downloads/app-ink-ellipse.png' });

// rough square, corners rounded off by hand
const square = [];
const corners = [[1010, 300], [1215, 296], [1220, 430], [1005, 434], [1010, 300]];
for (let i = 0; i < corners.length - 1; i += 1) {
    const [ax, ay] = corners[i];
    const [bx, by] = corners[i + 1];
    for (let t = 0; t <= 1; t += 0.1) square.push([ax + (bx - ax) * t, ay + (by - ay) * t + Math.sin(t * 6) * 2]);
}
square.push(corners[0]);
await stroke(square);
await alt('b');
await sleep(400);
await page.screenshot({ path: '/downloads/app-ink-rect.png' });
console.log(JSON.stringify({ log }, null, 2));
await browser.close();
