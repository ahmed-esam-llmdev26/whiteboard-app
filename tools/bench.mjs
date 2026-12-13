import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const log = [];
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));

// before shots: gallery and board
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle0' });
await sleep(900);
await page.screenshot({ path: '/downloads/before-gallery.png' });
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(900);
await page.screenshot({ path: '/downloads/before-board.png' });
await page.click('[title="Create"]');
await sleep(400);
await page.screenshot({ path: '/downloads/before-create.png' });
await page.keyboard.press('Escape');
await sleep(200);

// seed a heavy board and measure frame times while drawing and panning
await page.evaluate(() => {
    const store = window.__wb;
    const objects = [];
    const colors = ['#1b1b1b', '#0f6cbd', '#c4314b', '#107c10', '#ffb900'];
    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 2200; i += 1) {
        const kind = i % 11;
        const x = (rnd() - 0.5) * 5200;
        const y = (rnd() - 0.5) * 3200;
        const id = 'seed-' + i;
        const createdAt = Date.now();
        if (kind < 5) {
            const points = [];
            const n = 8 + Math.floor(rnd() * 20);
            for (let k = 0; k < n; k += 1) points.push({ x: x + k * 4, y: y + Math.sin(k / 2) * 14, p: 0.6 });
            objects.push({ id, kind: 'ink', tool: 'pen', color: colors[i % 5], size: 3, pressure: true, points, createdAt });
        } else if (kind < 8) {
            objects.push({ id, kind: 'note', x, y, w: 160, h: 140, color: '#fff3b8', text: 'note ' + i, createdAt });
        } else if (kind < 10) {
            objects.push({ id, kind: 'shape', shape: 'rect', x, y, w: 140, h: 90, stroke: '#1b1b1b', fill: null, lineWidth: 2, createdAt });
        } else {
            objects.push({ id, kind: 'text', x, y, w: 200, text: 'label ' + i, color: '#1b1b1b', fontSize: 18, createdAt });
        }
    }
    store.replaceDoc({ ...store.doc, objects });
});
await sleep(600);

const measure = async (label) => {
    const result = await page.evaluate(async () => {
        const frames = [];
        let last = performance.now();
        let running = true;
        const tick = (now) => { frames.push(now - last); last = now; if (running) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        return new Promise((resolve) => {
            setTimeout(() => {
                running = false;
                const sorted = frames.slice(2).sort((a, b) => a - b);
                const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] || 0;
                resolve({
                    frames: sorted.length,
                    p50: +at(0.5).toFixed(2),
                    p95: +at(0.95).toFixed(2),
                    worst: +(sorted[sorted.length - 1] || 0).toFixed(2),
                    over16: sorted.filter((f) => f > 16.7).length,
                    over32: sorted.filter((f) => f > 33).length,
                });
            }, 2600);
        });
    });
    return { label, ...result };
};

// 1. idle
const idle = await measure('idle');
// 2. drawing a long stroke
await page.click('[title="Ink (Alt+W)"]');
await sleep(200);
await page.mouse.move(300, 500);
await page.mouse.down();
const drawPromise = (async () => {
    for (let i = 0; i < 220; i += 1) { await page.mouse.move(300 + i * 3.4, 500 + Math.sin(i / 6) * 120); await sleep(10); }
    await page.mouse.up();
})();
const draw = await measure('drawing');
await drawPromise;
// 3. panning with the wheel
const panPromise = (async () => {
    for (let i = 0; i < 120; i += 1) { await page.mouse.wheel({ deltaY: 12, deltaX: 6 }); await sleep(14); }
})();
const pan = await measure('panning');
await panPromise;
await page.screenshot({ path: '/downloads/before-heavy.png' });
console.log(JSON.stringify({ idle, draw, pan, objects: await page.evaluate(() => window.__wb.doc.objects.length), log }, null, 2));
await browser.close();
