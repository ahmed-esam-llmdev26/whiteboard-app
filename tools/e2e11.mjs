import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') log.push('console: ' + m.text()); });
const shot = (name) => page.screenshot({ path: '/downloads/' + name });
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

// ---------- reactions ----------
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Reactions');
await sleep(350);
await shot('app-reactions-panel.png');
const reactionLabels = ['Star', 'Heart', 'Check', 'Cross', 'Thumbs up', 'Question', 'Smiley', 'Clap'];
for (const label of reactionLabels) {
    await page.click('[title="Create"]');
    await sleep(200);
    await clickText('.wb-create-item', 'Reactions');
    await sleep(300);
    await page.click('[title="' + label + '"]');
    await sleep(300);
}
await shot('app-reactions.png');

// ---------- note grid ----------
await page.click('[title="Create"]');
await sleep(250);
await clickText('.wb-create-item', 'Notes');
await sleep(350);
await shot('app-notes-panel.png');
await clickText('.wb-notes-grid', '3 × 3');
await sleep(600);
await shot('app-notegrid.png');

// ---------- lock content ----------
// select the demo note by clicking it, then lock it through the object menu
await page.click('[title="Select (Alt+S)"]');
await sleep(150);
await page.mouse.click(820, 380);
await sleep(300);
await shot('app-lock-selected.png');
const lockClicked = await clickText('.wb-object-lock', 'Lock');
await sleep(300);
await shot('app-lock-menu.png');
// try to drag the locked note: it must stay put
await page.mouse.move(820, 380);
await page.mouse.down();
await page.mouse.move(980, 520, { steps: 12 });
await page.mouse.up();
await sleep(300);
await shot('app-lock-drag.png');
// unlock through the object menu
const unlockClicked = await clickText('.wb-object-lock', 'Unlock');
await sleep(300);
await page.mouse.move(820, 380);
await page.mouse.down();
await page.mouse.move(980, 520, { steps: 12 });
await page.mouse.up();
await sleep(300);
await shot('app-unlock-drag.png');

// right-click menu on empty canvas
await page.keyboard.press('Escape');
await page.mouse.click(300, 760, { button: 'right' });
await sleep(300);
await shot('app-context-empty.png');
await page.keyboard.press('Escape');

// ---------- settings tour ----------
await page.click('[title="Settings"]');
await sleep(250);
await shot('app-settings-menu.png');
await clickText('.wb-menu-item', 'Take a tour');
await sleep(350);
await shot('app-tour-1.png');
await clickText('.wb-tour-btn', 'Next');
await clickText('.wb-tour-btn', 'Next');
await sleep(250);
await shot('app-tour-3.png');
await clickText('.wb-tour-btn', 'Next');
await clickText('.wb-tour-btn', 'Next');
await sleep(250);
await shot('app-tour-5.png');
await clickText('.wb-tour-btn', 'Done');
await sleep(300);
await shot('app-tour-closed.png');

console.log(JSON.stringify({ lockClicked, unlockClicked, log }, null, 2));
await browser.close();
