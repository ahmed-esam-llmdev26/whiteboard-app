/**
 * Second half of the audit: every check runs on a board this script builds itself,
 * so object identity and screen coordinates are exact. Selection is read back by
 * nudging with the arrow keys and diffing positions, never by guessing DOM state.
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:4173';
const DL = '/downloads/audit-dl2';
fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rows = [];
const only = process.argv.slice(2);
let CAM = { x: 720, y: 426, zoom: 1 };

const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
let cdp = null;

const objects = () => page.evaluate(() => window.__wb.doc.objects.map((o) => ({
    id: o.id, kind: o.kind, tool: o.tool, shape: o.shape, size: o.size, text: o.text, reaction: o.reaction,
    x: o.x, y: o.y, w: o.w, h: o.h, rotation: o.rotation || 0, locked: !!o.locked, hidden: !!o.hidden,
    points: o.points || null,
})));
const count = async (kind) => (await objects()).filter((o) => o.kind === kind).length;

const freshDoc = async (list, background = 'dot') => {
    if (!(await page.evaluate(() => !!window.__wb))) { await open('?demo'); }
    await page.evaluate(({ items, bg }) => {
        const now = Date.now();
        const objects = items.map((o, i) => ({ id: 'audit-' + i, createdAt: now, ...o }));
        window.__wb.replaceDoc({ id: 'audit-board', name: 'Audit board', createdAt: now, updatedAt: now, background: { kind: bg, color: '#ffffff' }, objects });
    }, { items: list, bg: background });
    await wait(450);
    const frame = await page.evaluate(() => {
        const cam = window.__wbCamera ? window.__wbCamera() : { x: 720, y: 426, zoom: 1 };
        const rect = document.querySelector('.wb-canvas').getBoundingClientRect();
        return { x: cam.x + rect.left, y: cam.y + rect.top, zoom: cam.zoom };
    });
    CAM = frame;
};

const open = async (query = '') => {
    await page.goto(BASE + '/' + query, { waitUntil: 'networkidle0' });
    await wait(650);
    cdp = await page.createCDPSession();
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL }).catch(() => {});
};

const note = (id, x, y, w = 220, h = 140, text = '') => ({ id, kind: 'note', x, y, w, h, color: '#fff3b8', text });
const shape = (id, x, y, w, h, name = 'rect') => ({ id, kind: 'shape', shape: name, x, y, w, h, stroke: '#1b1b1b', fill: null, lineWidth: 2 });

const boxOf = (o) => {
    if (o.kind === 'ink' && o.points) {
        const xs = o.points.map((p) => p.x); const ys = o.points.map((p) => p.y);
        return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    }
    return { x: o.x, y: o.y, w: o.w, h: o.h || (o.fontSize ? o.fontSize * 1.45 : 24) };
};
const screenCentre = (o) => {
    const b = boxOf(o);
    return [Math.round(b.x + b.w / 2 + CAM.x), Math.round(b.y + b.h / 2 + CAM.y)];
};

const draw = async (points, { pointerType = 'pen', force = 0.5 } = {}) => {
    const [first, ...rest] = points;
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: first[0], y: first[1], button: 'left', buttons: 1, clickCount: 1, pointerType, force });
    for (const [x, y] of rest) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1, pointerType, force });
    const last = points[points.length - 1];
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: last[0], y: last[1], button: 'left', buttons: 0, clickCount: 1, pointerType, force });
    await wait(200);
};
const line = (x0, y0, x1, y1, n = 16) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
const drag = async (x0, y0, x1, y1, steps = 14) => {
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x1, y1, { steps });
    await page.mouse.up();
    await wait(220);
};

/** Which objects are selected? Nudge right twice, diff, nudge back. */
const probe = async () => {
    const before = await objects();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await wait(220);
    const after = await objects();
    const ids = before.filter((b) => {
        const a = after.find((o) => o.id === b.id);
        return a && Math.abs(a.x - b.x - 2) < 0.02;
    }).map((b) => b.id);
    if (ids.length) {
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('ArrowLeft');
        await wait(200);
    }
    return ids;
};

const clickText = async (selector, text) => page.evaluate(({ sel, wanted }) => {
    const hit = [...document.querySelectorAll(sel)].find((el) => (el.textContent || '').trim().toLowerCase().startsWith(wanted.toLowerCase()));
    if (!hit) return false;
    hit.click();
    return true;
}, { sel: selector, wanted: text });

const openCreate = async () => {
    await page.keyboard.press('Escape');
    await wait(150);
    const open = await page.$('.wb-create');
    if (!open) await page.click('[title="Create"]');
    await wait(250);
};

const clickCreate = async (label) => {
    await openCreate();
    const ok = await clickText('.wb-create-item', label);
    await wait(350);
    return ok;
};

const menuClick = async (label) => page.evaluate((wanted) => {
    const hit = [...document.querySelectorAll('.wb-object-menu button')].find((el) => (el.textContent || '').trim().toLowerCase().startsWith(wanted.toLowerCase()) || (el.title || '').toLowerCase().startsWith(wanted.toLowerCase()));
    if (!hit) return false;
    hit.click();
    return true;
}, label);

const check = async (group, feature, fn) => {
    if (only.length && !only.some((word) => group.toLowerCase().includes(word) || feature.toLowerCase().includes(word))) return;
    try {
        const result = await fn();
        rows.push({ group, feature, state: result.state, note: result.note });
    } catch (error) {
        rows.push({ group, feature, state: 'broken', note: String((error && error.message) || error).slice(0, 160) });
    }
};

await open('?demo');

/* --------------------------------------------------------------- objects */
await check('objects', 'Text box: insert and edit', async () => {
    await freshDoc([]);
    const opened = await clickCreate('Text');
    const texts = (await objects()).filter((o) => o.kind === 'text');
    if (!opened || !texts.length) return { state: 'broken', note: 'Create > Text added nothing (panel item found=' + opened + ')' };
    const [cx, cy] = screenCentre(texts[0]);
    await page.mouse.click(cx, cy, { clickCount: 2 });
    await wait(400);
    const editor = await page.$('.wb-text-editor');
    let typed = false;
    if (editor) {
        await editor.click({ clickCount: 3 });
        await page.keyboard.type('Parity pass');
        await page.keyboard.press('Escape');
        await wait(350);
        typed = (await objects()).some((o) => o.kind === 'text' && o.text === 'Parity pass');
    }
    return { state: typed ? 'works' : editor ? 'partial' : 'broken', note: 'inserted, editor=' + !!editor + ', typed=' + typed };
});

await check('objects', 'Reactions', async () => {
    await freshDoc([]);
    await clickCreate('Reactions');
    const buttons = await page.$$('.wb-reaction');
    if (buttons.length) await buttons[0].click();
    await wait(350);
    const after = await count('reaction');
    return { state: buttons.length === 8 && after === 1 ? 'works' : 'broken', note: buttons.length + ' offered, ' + after + ' placed' };
});

await check('objects', 'Images: insert a PNG', async () => {
    await freshDoc([]);
    await openCreate();
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 5000 }), clickText('.wb-create-item', 'Images')]);
    await chooser.accept(['/downloads/before-board.png']);
    await wait(1200);
    const images = (await objects()).filter((o) => o.kind === 'image');
    const last = images[images.length - 1];
    await page.screenshot({ path: '/downloads/audit2-image.png' });
    return { state: last && last.w > 0 ? 'works' : 'broken', note: last ? Math.round(last.w) + 'x' + Math.round(last.h) + ' placed' : 'no image object' };
});

await check('objects', 'PDF insert', async () => {
    const pdf = fs.readdirSync('/downloads').find((name) => name.toLowerCase().endsWith('.pdf'));
    if (!pdf) return { state: 'unverified', note: 'no PDF fixture on this machine' };
    await freshDoc([]);
    await openCreate();
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 5000 }), clickText('.wb-create-item', 'Documents')]);
    await chooser.accept(['/downloads/' + pdf]);
    await wait(4000);
    const images = (await objects()).filter((o) => o.kind === 'image');
    await page.screenshot({ path: '/downloads/audit2-pdf.png' });
    return { state: images.length ? 'works' : 'broken', note: images.length + ' page images placed from ' + pdf };
});

/* --------------------------------------------------------------- select */
const TWO = () => [note('n1', -300, -160), shape('s1', 60, -140, 240, 160)];

await check('select', 'Marquee selection', async () => {
    await freshDoc(TWO());
    await page.click('[title^="Select"]');
    await drag(360, 200, 1060, 560, 16);
    const ids = await probe();
    return { state: ids.length === 2 ? 'works' : 'broken', note: 'selected after marquee: ' + JSON.stringify(ids) };
});

await check('select', 'Lasso selection', async () => {
    await freshDoc(TWO());
    await page.click('[title^="Lasso"]');
    const centre = [Math.round(-300 + 110 + CAM.x), Math.round(-160 + 70 + CAM.y)];
    const ring = [];
    for (let i = 0; i <= 24; i += 1) {
        const a = (Math.PI * 2 * i) / 24;
        ring.push([centre[0] + Math.cos(a) * 130, centre[1] + Math.sin(a) * 100]);
    }
    await draw(ring, { pointerType: 'mouse', force: undefined });
    const ids = await probe();
    return { state: ids.includes('n1') ? 'works' : 'broken', note: 'selected after lasso: ' + JSON.stringify(ids) };
});

await check('select', 'Multi-select with Shift', async () => {
    await freshDoc(TWO());
    await page.click('[title^="Select"]');
    const objectsNow = await objects();
    const n = objectsNow.find((o) => o.id === 'n1');
    const s = objectsNow.find((o) => o.id === 's1');
    await page.mouse.click(...screenCentre(n));
    await wait(250);
    await page.keyboard.down('Shift');
    await page.mouse.click(...screenCentre(s));
    await page.keyboard.up('Shift');
    await wait(300);
    const ids = await probe();
    return { state: ids.length === 2 ? 'works' : 'broken', note: 'selected: ' + JSON.stringify(ids) };
});

await check('select', 'Resize by corner handle', async () => {
    await freshDoc([shape('s1', 60, -140, 240, 160)]);
    await page.click('[title^="Select"]');
    const before = (await objects())[0];
    await page.mouse.click(...screenCentre(before));
    await wait(300);
    const selected = await probe();
    const cur = (await objects()).find((o) => o.id === 's1');
    const cornerX = Math.round(cur.x + cur.w + CAM.x);
    const cornerY = Math.round(cur.y + cur.h + CAM.y);
    await drag(cornerX, cornerY, cornerX + 100, cornerY + 70, 12);
    const after = (await objects())[0];
    const grew = after.w > before.w + 40 && after.h > before.h + 20;
    await page.screenshot({ path: '/downloads/audit2-resize.png' });
    return { state: grew ? 'works' : 'broken', note: 'selected=' + JSON.stringify(selected) + ' ' + Math.round(before.w) + 'x' + Math.round(before.h) + ' -> ' + Math.round(after.w) + 'x' + Math.round(after.h) };
});

await check('select', 'Rotate by knob', async () => {
    await freshDoc([shape('s1', 60, -140, 240, 160)]);
    await page.click('[title^="Select"]');
    const before = (await objects())[0];
    await page.mouse.click(...screenCentre(before));
    await wait(300);
    const knobX = Math.round(before.x + before.w / 2 + CAM.x);
    const knobY = Math.round(before.y - 30 + CAM.y);
    await drag(knobX, knobY, knobX + 80, knobY + 60, 14);
    const after = (await objects())[0];
    await page.screenshot({ path: '/downloads/audit2-rotate.png' });
    return { state: Math.abs(after.rotation) > 0.05 ? 'works' : 'broken', note: 'rotation ' + before.rotation.toFixed(3) + ' -> ' + after.rotation.toFixed(3) + ' rad' };
});

await check('select', 'Snapping to another object', async () => {
    await freshDoc([note('n1', -300, -160), shape('s1', 60, -140, 240, 160)]);
    await page.click('[title^="Select"]');
    const before = await objects();
    const n = before.find((o) => o.id === 'n1');
    const s = before.find((o) => o.id === 's1');
    const [cx, cy] = screenCentre(n);
    await page.mouse.click(cx, cy);
    await wait(250);
    const selected = await probe();
    // drag so the note's left edge lands 4px from the rectangle's left edge
    const dx = (s.x + 4) - n.x;
    await drag(cx, cy, cx + Math.round(dx), cy + 10, 18);
    const after = (await objects()).find((o) => o.id === 'n1');
    const snapped = Math.abs(after.x - s.x) < 1.5;
    return { state: snapped ? 'works' : 'broken', note: 'selected=' + JSON.stringify(selected) + ' note.x ' + n.x.toFixed(1) + ' -> ' + after.x.toFixed(1) + ' against rect.x ' + s.x.toFixed(1) };
});

await check('select', 'Z-order (Ctrl+Shift+] and [)', async () => {
    await freshDoc([note('n1', -300, -160), shape('s1', 60, -140, 240, 160)]);
    await page.click('[title^="Select"]');
    const n = (await objects()).find((o) => o.id === 'n1');
    await page.mouse.click(...screenCentre(n));
    await wait(250);
    const selected = await probe();
    await page.keyboard.down('Control'); await page.keyboard.down('Shift');
    await page.keyboard.press(']');
    await page.keyboard.up('Shift'); await page.keyboard.up('Control');
    await wait(300);
    const order = (await objects()).map((o) => o.id);
    await page.keyboard.down('Control'); await page.keyboard.down('Shift');
    await page.keyboard.press('[');
    await page.keyboard.up('Shift'); await page.keyboard.up('Control');
    await wait(300);
    const backOrder = (await objects()).map((o) => o.id);
    const ok = order[order.length - 1] === 'n1' && backOrder[0] === 'n1';
    return { state: ok ? 'works' : 'broken', note: 'selected=' + JSON.stringify(selected) + ' front: ' + order.join(',') + ' back: ' + backOrder.join(',') };
});

await check('select', 'Lock holds an object still', async () => {
    await freshDoc([note('n1', -300, -160)]);
    await page.click('[title^="Select"]');
    const n = (await objects())[0];
    const [cx, cy] = screenCentre(n);
    await page.mouse.click(cx, cy);
    await wait(300);
    const selected = await probe();
    const locked = await menuClick('Lock');
    await wait(300);
    const before = (await objects())[0];
    await drag(cx, cy, cx + 140, cy + 110, 10);
    const after = (await objects())[0];
    const held = Math.abs(after.x - before.x) < 0.5;
    return { state: locked && before.locked && held ? 'works' : 'broken', note: 'selected=' + JSON.stringify(selected) + ' menu=' + locked + ' locked=' + before.locked + ' held=' + held };
});

await check('select', 'Duplicate (Ctrl+D)', async () => {
    await freshDoc([note('n1', -300, -160)]);
    await page.click('[title^="Select"]');
    await page.mouse.click(...screenCentre((await objects())[0]));
    await wait(300);
    await page.keyboard.down('Control'); await page.keyboard.press('d'); await page.keyboard.up('Control');
    await wait(350);
    const after = await objects();
    return { state: after.length === 2 ? 'works' : 'missing', note: after.length + ' objects after Ctrl+D' };
});

await check('select', 'Copy and paste (Ctrl+C, Ctrl+V)', async () => {
    await freshDoc([note('n1', -300, -160)]);
    await page.click('[title^="Select"]');
    await page.mouse.click(...screenCentre((await objects())[0]));
    await wait(300);
    await page.keyboard.down('Control'); await page.keyboard.press('c'); await page.keyboard.up('Control');
    await wait(200);
    await page.keyboard.down('Control'); await page.keyboard.press('v'); await page.keyboard.up('Control');
    await wait(350);
    const after = await objects();
    return { state: after.length === 2 ? 'works' : 'missing', note: after.length + ' objects after copy and paste' };
});

await check('select', 'Keyboard shortcuts (tools and ruler)', async () => {
    await freshDoc([note('n1', -300, -160)]);
    const seen = {};
    const activeTool = () => page.evaluate(() => [...document.querySelectorAll('.wb-inkbar .is-active')].map((el) => el.title).join('+'));
    for (const [key, label] of [['w', 'pen'], ['x', 'eraser'], ['h', 'highlighter'], ['l', 'laser']]) {
        await page.keyboard.down('Alt'); await page.keyboard.press(key); await page.keyboard.up('Alt');
        await wait(250);
        seen[label] = (await activeTool()) || 'none';
    }
    await page.keyboard.down('Alt'); await page.keyboard.press('r'); await page.keyboard.up('Alt');
    await wait(300);
    await page.screenshot({ path: '/downloads/audit2-ruler.png' });
    await draw(line(300, 700, 520, 690));
    const ink = (await objects()).filter((o) => o.kind === 'ink').pop();
    let collinear = null;
    if (ink && ink.points && ink.points.length > 2) {
        const [a, b] = [ink.points[0], ink.points[ink.points.length - 1]];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        collinear = Math.max(...ink.points.map((p) => Math.abs(((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len)));
    }
    await page.keyboard.down('Alt'); await page.keyboard.press('s'); await page.keyboard.up('Alt');
    await wait(200);
    const selectActive = await page.$eval('[title^="Select"]', (el) => el.className.includes('is-active'));
    return { state: Object.values(seen).every((v) => v !== 'none') && selectActive ? 'works' : 'broken', note: 'Alt tools: ' + JSON.stringify(seen) + ', Alt+S select=' + selectActive + ', ruler straightness max deviation=' + (collinear === null ? 'n/a' : collinear.toFixed(2) + 'px') };
});

/* --------------------------------------------------------------- present */
await check('present', 'Progressive reveal', async () => {
    await freshDoc([note('n1', -300, -160), shape('s1', 60, -140, 240, 160)]);
    await page.click('[title^="Select"]');
    await page.mouse.click(...screenCentre((await objects()).find((o) => o.id === 'n1')));
    await wait(300);
    const selected = await probe();
    const staged = await menuClick('Hide');
    await wait(300);
    const hiddenAfterStage = (await objects()).find((o) => o.id === 'n1').hidden;
    await page.click('[title="Present with progressive reveal"]');
    await wait(400);
    const hud = (await page.$('.wb-present-hud')) !== null;
    await page.screenshot({ path: '/downloads/audit2-reveal-before.png' });
    await page.click('.wb-present-reveal');
    await wait(400);
    const revealed = !(await objects()).find((o) => o.id === 'n1').hidden;
    await page.keyboard.press('Escape');
    await wait(200);
    return { state: staged && hiddenAfterStage && hud && revealed ? 'works' : 'broken', note: 'selected=' + JSON.stringify(selected) + ' staged=' + hiddenAfterStage + ' hud=' + hud + ' revealed=' + revealed };
});

await check('present', 'Ruler constrains ink to a straight line', async () => {
    await open('?demo');
    await freshDoc([]);
    const rect = await page.$eval('.wb-canvas', (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; });
    const rulerY = Math.round(rect.top + rect.height / 2 - 150);
    const rulerX = Math.round(rect.left + rect.width / 2 - 200);
    await page.keyboard.down('Alt'); await page.keyboard.press('r'); await page.keyboard.up('Alt');
    await wait(350);
    await page.keyboard.down('Alt'); await page.keyboard.press('w'); await page.keyboard.up('Alt');
    await wait(250);
    await draw([[rulerX, rulerY], [rulerX + 60, rulerY + 34], [rulerX + 140, rulerY - 26], [rulerX + 220, rulerY + 18], [rulerX + 300, rulerY]]);
    const ink = (await objects()).filter((o) => o.kind === 'ink').pop();
    await page.screenshot({ path: '/downloads/audit2-ruler-draw.png' });
    if (!ink || !ink.points) return { state: 'broken', note: 'no stroke recorded' };
    const ys = ink.points.map((p) => p.y);
    const spread = Math.max(...ys) - Math.min(...ys);
    return { state: spread < 1 ? 'works' : 'broken', note: 'pointer wandered 34px off the ruler; ink stayed within ' + spread.toFixed(2) + 'px of the straight edge (' + ink.points.length + ' points)' };
});

/* ----------------------------------------------------------------- shell */
await check('shell', 'Autosave and reopen from the gallery', async () => {
    await open('');
    const newTile = await page.$('.wb-new-tile');
    if (!newTile) return { state: 'broken', note: 'no create tile on the gallery' };
    await newTile.click();
    await wait(900);
    await freshDoc([note('n1', -300, -160)], 'dot');
    const name = await page.evaluate(() => window.__wb.doc.name);
    await wait(1600);
    await page.reload({ waitUntil: 'networkidle0' });
    await wait(900);
    const tiles = await page.$$('.wb-tile');
    const onGallery = tiles.length > 0 && !(await page.$('.wb-stage'));
    if (onGallery) {
        const hit = await page.evaluate((wanted) => {
            const tile = [...document.querySelectorAll('.wb-tile')].find((el) => el.textContent.includes(wanted));
            if (!tile) return false;
            tile.click();
            return true;
        }, name);
        if (!hit) return { state: 'broken', note: 'board "' + name + '" not found on the gallery after reload' };
        await wait(1000);
    }
    const after = await count('note');
    return { state: after >= 1 ? 'works' : 'broken', note: 'board "' + name + '" reopened with ' + after + ' note(s); gallery first=' + onGallery };
});

await browser.close();
fs.writeFileSync('/downloads/audit2.json', JSON.stringify({ rows, errors }, null, 2));
for (const row of rows) console.log([row.group, row.feature, row.state, row.note].join(' :: '));
console.log('errors: ' + JSON.stringify(errors.slice(0, 6)));
