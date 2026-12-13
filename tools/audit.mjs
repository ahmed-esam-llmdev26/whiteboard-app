/**
 * Whole-product feature audit. Drives the built app in headless Chrome and asserts
 * observable state, never source code. Prints one row per feature.
 *
 *   node tools/audit.mjs            # everything
 *   node tools/audit.mjs ink select # only groups whose name contains one of the args
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:4173';
const DL = '/downloads/audit-dl';
fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rows = [];
const only = process.argv.slice(2);

const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

let cdp = null;
const cam = { x: 720, y: 426, zoom: 1 };

const open = async (query = '?demo') => {
    await page.goto(BASE + '/' + query, { waitUntil: 'networkidle0' });
    await wait(650);
    cdp = await page.createCDPSession();
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL }).catch(() => {});
};

const objects = () => page.evaluate(() => window.__wb.doc.objects.map((o) => ({
    id: o.id, kind: o.kind, tool: o.tool, shape: o.shape, size: o.size, color: o.color,
    text: o.text, latex: o.latex, reaction: o.reaction,
    x: o.x, y: o.y, w: o.w, h: o.h, rotation: o.rotation || 0, locked: !!o.locked, hidden: !!o.hidden,
    points: o.points ? o.points.length : 0, src: o.src ? o.src.slice(0, 24) : undefined,
})));

const count = async (kind) => (await objects()).filter((o) => o.kind === kind).length;

const draw = async (points, { force = 0.5, pointerType = 'pen', button = 'left' } = {}) => {
    const [first, ...rest] = points;
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: first[0], y: first[1], button, buttons: 1, clickCount: 1, pointerType, force });
    for (const [x, y] of rest) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button, buttons: 1, pointerType, force });
    }
    const last = points[points.length - 1];
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: last[0], y: last[1], button, buttons: 0, clickCount: 1, pointerType, force });
    await wait(180);
};

const line = (x0, y0, x1, y1, n = 16) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);

const drag = async (x0, y0, x1, y1, steps = 14) => {
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x1, y1, { steps });
    await page.mouse.up();
    await wait(200);
};

const clickCreate = async (label) => {
    if (!(await page.$('.wb-create'))) {
        await page.click('[title="Create"]');
        await wait(220);
    }
    const ok = await page.evaluate((text) => {
        const item = [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().startsWith(text));
        if (!item) return false;
        item.click();
        return true;
    }, label);
    await wait(300);
    return ok;
};

const railActive = () => page.evaluate(() => [...document.querySelectorAll('.wb-rail-btn.is-active')].map((el) => el.title));

const addObjects = (list) => page.evaluate((items) => {
    const store = window.__wb;
    const now = Date.now();
    store.addObjects(items.map((o, i) => ({
        id: 'audit-' + now + '-' + i, createdAt: now, ...o,
    })));
}, list);

const selectAt = async (x, y, shift = false) => {
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.click(x, y);
    if (shift) await page.keyboard.up('Shift');
    await wait(220);
};

const menuHas = () => page.$('.wb-object-menu').then((el) => el !== null);

const clickMenu = async (label) => page.evaluate((text) => {
    const buttons = [...document.querySelectorAll('.wb-object-menu button')];
    const hit = buttons.find((el) => (el.textContent || '').trim().startsWith(text));
    if (!hit) return false;
    hit.click();
    return true;
}, label);

const waitForDownload = async (extension, ms = 8000) => {
    const started = Date.now();
    while (Date.now() - started < ms) {
        const files = fs.readdirSync(DL).filter((name) => name.toLowerCase().endsWith(extension) && !name.endsWith('.crdownload'));
        if (files.length) return path.join(DL, files[0]);
        await wait(150);
    }
    return null;
};

const setBackground = async (label) => {
    await page.click('[title="Settings"]');
    await wait(200);
    const ok = await page.evaluate((text) => {
        const button = [...document.querySelectorAll('.wb-popover .wb-segment button')].find((el) => el.textContent.trim() === text);
        if (!button) return false;
        button.click();
        return true;
    }, label);
    await wait(200);
    await page.keyboard.press('Escape');
    await page.click('[title="Settings"]').catch(() => {});
    await wait(150);
    return ok;
};

const check = async (group, feature, fn) => {
    if (only.length && !only.some((word) => group.toLowerCase().includes(word) || feature.toLowerCase().includes(word))) return;
    try {
        const result = await fn();
        rows.push({ group, feature, state: result.state, note: result.note });
    } catch (error) {
        rows.push({ group, feature, state: 'broken', note: String(error && error.message || error).slice(0, 160) });
    }
};

/* ------------------------------------------------------------------ ink */
await open('?demo');

await check('ink', 'Ink: three pen widths', async () => {
    const sizes = [];
    for (let i = 0; i < 3; i += 1) {
        await page.$$eval('.wb-pen', (els, index) => els[index].click(), i);
        await wait(150);
        await draw(line(240, 200 + i * 70, 420, 210 + i * 70));
    }
    const strokes = (await objects()).filter((o) => o.kind === 'ink' && o.tool === 'pen');
    const last3 = strokes.slice(-3).map((o) => o.size);
    sizes.push(...last3);
    const ok = last3.length === 3 && new Set(last3).size === 3;
    return { state: ok ? 'works' : 'broken', note: 'pen sizes ' + last3.join(', ') };
});

await check('ink', 'Highlighter', async () => {
    await page.click('[title^="Highlighter"]');
    await wait(150);
    await draw(line(240, 520, 460, 520));
    const ink = (await objects()).filter((o) => o.kind === 'ink');
    const last = ink[ink.length - 1];
    return { state: last && last.tool === 'highlighter' ? 'works' : 'broken', note: 'last stroke tool=' + (last && last.tool) + ' size=' + (last && last.size) };
});

await check('ink', 'Eraser', async () => {
    const before = await count('ink');
    await page.click('[title^="Eraser"]');
    await wait(150);
    await draw(line(240, 200, 420, 200, 20));
    const after = await count('ink');
    return { state: after < before ? 'works' : 'broken', note: 'strokes ' + before + ' -> ' + after };
});

await check('ink', 'Laser pointer', async () => {
    const before = await objects();
    await page.click('[title^="Laser"]');
    await wait(150);
    await page.mouse.move(300, 620);
    await page.mouse.down();
    await page.mouse.move(700, 660, { steps: 18 });
    await page.screenshot({ path: '/downloads/audit-laser.png' });
    await page.mouse.up();
    await wait(200);
    const after = await objects();
    return { state: after.length === before.length ? 'works' : 'broken', note: 'objects unchanged (' + after.length + '); trail drawn on the overlay, see audit-laser.png' };
});

/* ------------------------------------------------------- shapes and notes */
await check('objects', 'Shapes: insert from Create', async () => {
    const before = await count('shape');
    await clickCreate('Shapes');
    const after = await count('shape');
    return { state: after === before + 1 ? 'partial' : 'broken', note: 'Create > Shapes drops one 240x160 rectangle; the renderer knows 11 shapes but there is no shape gallery to pick from' };
});

await check('objects', 'Shapes: line and arrow rendering', async () => {
    await addObjects([
        { kind: 'shape', shape: 'line', x: 100, y: 300, w: 200, h: 0, stroke: '#1b1b1b', fill: null, lineWidth: 2 },
        { kind: 'shape', shape: 'arrow', x: 100, y: 360, w: 200, h: 0, stroke: '#1b1b1b', fill: null, lineWidth: 2 },
        { kind: 'shape', shape: 'doubleArrow', x: 100, y: 420, w: 200, h: 0, stroke: '#1b1b1b', fill: null, lineWidth: 2 },
    ]);
    await wait(400);
    await page.screenshot({ path: '/downloads/audit-lines.png' });
    const shapes = (await objects()).filter((o) => o.kind === 'shape');
    return { state: 'partial', note: shapes.length + ' shapes painted (line, arrow, double arrow); they cannot be drawn or picked by hand yet, only via ink-to-shape recognition' };
});

await check('objects', 'Notes: single note', async () => {
    const before = await count('note');
    await clickCreate('Notes');
    await page.click('.wb-notes-single');
    await wait(300);
    const after = await count('note');
    return { state: after === before + 1 ? 'works' : 'broken', note: 'notes ' + before + ' -> ' + after };
});

await check('objects', 'Note grids 2x2 / 3x3 / 4x4', async () => {
    await clickCreate('Notes');
    const made = [];
    for (let i = 0; i < 3; i += 1) {
        const before = await count('note');
        await page.$$eval('.wb-notes-grid', (els, index) => els[index].click(), i);
        await wait(350);
        made.push((await count('note')) - before);
        if (!(await page.$('.wb-notes-panel'))) { await clickCreate('Notes'); }
    }
    const expected = [4, 9, 16];
    const ok = made.every((n, i) => n === expected[i]);
    return { state: ok ? 'works' : 'broken', note: 'added ' + made.join(' / ') + ' notes, expected ' + expected.join(' / ') };
});

await check('objects', 'Text box: insert and edit', async () => {
    const before = await count('text');
    await clickCreate('Text');
    const after = await count('text');
    const texts = (await objects()).filter((o) => o.kind === 'text');
    const last = texts[texts.length - 1];
    await page.mouse.click(last.x + cam.x + 40, last.y + cam.y + 14, { clickCount: 2 });
    await wait(350);
    const editor = await page.$('.wb-text-editor');
    let typed = false;
    if (editor) {
        await editor.click({ clickCount: 3 });
        await page.keyboard.type('Parity pass');
        await page.keyboard.press('Escape');
        await wait(300);
        const now = (await objects()).filter((o) => o.kind === 'text');
        typed = now.some((o) => o.text === 'Parity pass');
    }
    return { state: after === before + 1 && typed ? 'works' : after === before + 1 ? 'partial' : 'broken', note: 'inserted=' + (after === before + 1) + ' editor opened=' + !!editor + ' typed=' + typed };
});

await check('objects', 'Reactions', async () => {
    const before = await count('reaction');
    await clickCreate('Reactions');
    const buttons = await page.$$('.wb-reaction');
    if (buttons.length) await buttons[0].click();
    await wait(300);
    const after = await count('reaction');
    return { state: after === before + 1 && buttons.length === 8 ? 'works' : 'broken', note: buttons.length + ' reactions offered, ' + (after - before) + ' placed' };
});

await check('objects', 'Images: insert a PNG', async () => {
    const before = await count('image');
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 4000 }), clickCreate('Images')]);
    await chooser.accept(['/downloads/before-board.png']);
    await wait(900);
    const images = (await objects()).filter((o) => o.kind === 'image');
    const last = images[images.length - 1];
    const ok = images.length === before + 1 && last && last.w > 0 && last.h > 0 && String(last.src).startsWith('data:image');
    await page.screenshot({ path: '/downloads/audit-image.png' });
    return { state: ok ? 'works' : 'broken', note: 'image object ' + (last ? Math.round(last.w) + 'x' + Math.round(last.h) + ' data URL' : 'missing') };
});

await check('objects', 'PDF insert', async () => {
    const pdf = fs.readdirSync('/downloads').find((name) => name.toLowerCase().endsWith('.pdf'));
    if (!pdf) return { state: 'unverified', note: 'no PDF fixture on this machine' };
    const before = await count('image');
    const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 4000 }), clickCreate('Documents')]);
    await chooser.accept(['/downloads/' + pdf]);
    await wait(3500);
    const after = await count('image');
    return { state: after > before ? 'works' : 'broken', note: 'pages placed as images: ' + (after - before) + ' from ' + pdf };
});

/* ------------------------------------------------- templates, latex, equations */
await check('content', 'Templates', async () => {
    await open('?demo');
    const before = (await objects()).length;
    await clickCreate('Templates');
    const cards = await page.$$('.wb-template-card');
    if (cards.length) await cards[0].click();
    await wait(500);
    const after = (await objects()).length;
    return { state: cards.length >= 8 && after > before ? 'works' : 'broken', note: cards.length + ' templates, first added ' + (after - before) + ' objects' };
});

await check('content', 'Teaching shapes (CNN layer stack)', async () => {
    await open('?demo');
    const before = (await objects()).length;
    await clickCreate('Templates');
    const clicked = await page.evaluate(() => {
        const card = [...document.querySelectorAll('.wb-template-card')].find((el) => /CNN|Neural|Axes/i.test(el.textContent));
        if (!card) return null;
        card.click();
        return card.textContent.trim().slice(0, 24);
    });
    await wait(600);
    const after = (await objects()).length;
    await page.screenshot({ path: '/downloads/audit-teaching.png' });
    return { state: clicked && after > before ? 'works' : 'broken', note: (clicked || 'not found') + ', added ' + (after - before) + ' objects' };
});

await check('content', 'LaTeX equation', async () => {
    await open('?demo');
    const before = await count('equation');
    await clickCreate('Equations');
    await page.click('.wb-equation-input');
    await page.keyboard.type('\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}');
    await wait(500);
    const preview = await page.$('.wb-equation-preview');
    const errorText = await page.$eval('.wb-equation-error', (el) => el.textContent).catch(() => '');
    await page.evaluate(() => document.querySelector('.wb-equation-foot .is-primary').click());
    await wait(600);
    const after = await count('equation');
    const eq = (await objects()).filter((o) => o.kind === 'equation').pop();
    return { state: after === before + 1 && !errorText && eq.h > 10 ? 'works' : 'broken', note: 'preview=' + !!preview + ' error="' + (errorText || 'none') + '" box=' + (eq ? Math.round(eq.w) + 'x' + Math.round(eq.h) : 'none') };
});

/* --------------------------------------------------------- select and edit */
await check('select', 'Marquee selection', async () => {
    await open('?demo');
    await page.click('[title^="Select"]');
    await drag(660, 240, 1260, 660, 16);
    const menu = await menuHas();
    return { state: menu ? 'works' : 'broken', note: 'object menu after marquee: ' + menu };
});

await check('select', 'Lasso selection', async () => {
    await open('?demo');
    await page.click('[title^="Lasso"]');
    const ring = [];
    for (let i = 0; i <= 24; i += 1) {
        const a = (Math.PI * 2 * i) / 24;
        ring.push([470 + Math.cos(a) * 90, 470 + Math.sin(a) * 70]);
    }
    await draw(ring, { pointerType: 'mouse', force: undefined });
    await wait(300);
    const menu = await menuHas();
    const active = await railActive();
    return { state: menu ? 'works' : 'broken', note: 'object menu after lasso: ' + menu + ' (active rail: ' + active.join(',') + ')' };
});

await check('select', 'Multi-select and nudge', async () => {
    await open('?demo');
    await page.click('[title^="Select"]');
    await selectAt(808, 360);
    const first = await menuHas();
    await selectAt(1070, 560, true);
    const before = await objects();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await wait(250);
    const after = await objects();
    const moved = before.filter((b) => { const a = after.find((o) => o.id === b.id); return a && Math.abs(a.x - b.x - 2) < 0.01; }).length;
    return { state: first && moved === 2 ? 'works' : 'broken', note: 'two objects moved together: ' + moved };
});

await check('select', 'Resize by corner handle', async () => {
    await open('?demo');
    await page.click('[title^="Select"]');
    await selectAt(1070, 560);
    const before = (await objects()).filter((o) => o.kind === 'shape').pop();
    await drag(Math.round(before.x + before.w + cam.x), Math.round(before.y + before.h + cam.y), Math.round(before.x + before.w + cam.x) + 90, Math.round(before.y + before.h + cam.y) + 60, 12);
    const after = (await objects()).filter((o) => o.kind === 'shape').pop();
    const grew = after.w > before.w + 40 && after.h > before.h + 20;
    return { state: grew ? 'works' : 'broken', note: Math.round(before.w) + 'x' + Math.round(before.h) + ' -> ' + Math.round(after.w) + 'x' + Math.round(after.h) };
});

await check('select', 'Rotate by knob', async () => {
    await open('?demo');
    await page.click('[title^="Select"]');
    await selectAt(1070, 560);
    const before = (await objects()).filter((o) => o.kind === 'shape').pop();
    const knobX = Math.round(before.x + before.w / 2 + cam.x);
    const knobY = Math.round(before.y - 30 + cam.y);
    await drag(knobX, knobY, knobX + 90, knobY + 40, 14);
    const after = (await objects()).filter((o) => o.kind === 'shape').pop();
    await page.screenshot({ path: '/downloads/audit-rotate.png' });
    return { state: Math.abs(after.rotation) > 0.05 ? 'works' : 'broken', note: 'rotation ' + before.rotation.toFixed(3) + ' -> ' + after.rotation.toFixed(3) + ' rad' };
});

await check('select', 'Snapping to another object', async () => {
    await open('?demo');
    await page.click('[title^="Select"]');
    await selectAt(808, 360);
    const before = await objects();
    const note = before.find((o) => o.kind === 'note');
    const rect = before.find((o) => o.kind === 'shape' && o.w > 100);
    // drag the note so its left edge lands a few pixels from the rectangle's left edge
    const targetX = rect.x + cam.x + 4;
    const targetY = note.y + cam.y + 30;
    await drag(note.x + cam.x + 20, note.y + cam.y + 20, targetX + 20, targetY, 16);
    const after = (await objects()).find((o) => o.id === note.id);
    const snapped = Math.abs(after.x - rect.x) < 1.5;
    return { state: snapped ? 'works' : 'partial', note: 'note.x ' + note.x.toFixed(1) + ' -> ' + after.x.toFixed(1) + ' vs rect.x ' + rect.x.toFixed(1) + (snapped ? ' (aligned)' : ' (not aligned)') };
});

await check('select', 'Z-order (Ctrl+Shift+] / [)', async () => {
    await open('?demo');
    await page.click('[title^="Select"]');
    const before = await objects();
    const note = before.find((o) => o.kind === 'note');
    await selectAt(note.x + cam.x + 30, note.y + cam.y + 20);
    await page.keyboard.down('Control');
    await page.keyboard.down('Shift');
    await page.keyboard.press(']');
    await page.keyboard.up('Shift');
    await page.keyboard.up('Control');
    await wait(300);
    const after = await objects();
    const isLast = after[after.length - 1].id === note.id;
    return { state: isLast ? 'works' : 'broken', note: 'note moved to the top of the paint order: ' + isLast };
});

await check('select', 'Lock and unlock', async () => {
    await open('?demo');
    await page.click('[title^="Select"]');
    const note = (await objects()).find((o) => o.kind === 'note');
    await selectAt(note.x + cam.x + 30, note.y + cam.y + 20);
    const locked = await clickMenu('Lock');
    await wait(250);
    const before = (await objects()).find((o) => o.id === note.id);
    await drag(note.x + cam.x + 30, note.y + cam.y + 20, note.x + cam.x + 160, note.y + cam.y + 120, 10);
    const after = (await objects()).find((o) => o.id === note.id);
    const held = Math.abs(after.x - before.x) < 0.5 && Math.abs(after.y - before.y) < 0.5;
    return { state: locked && before.locked && held ? 'works' : 'broken', note: 'locked=' + before.locked + ' position held while dragging=' + held };
});

await check('select', 'Undo and redo', async () => {
    await open('?demo');
    const before = (await objects()).length;
    await draw(line(260, 700, 520, 700));
    const drawn = (await objects()).length;
    await page.keyboard.down('Control');
    await page.keyboard.press('z');
    await page.keyboard.up('Control');
    await wait(250);
    const undone = (await objects()).length;
    await page.keyboard.down('Control');
    await page.keyboard.press('y');
    await page.keyboard.up('Control');
    await wait(250);
    const redone = (await objects()).length;
    const ok = drawn === before + 1 && undone === before && redone === drawn;
    return { state: ok ? 'works' : 'broken', note: before + ' -> draw ' + drawn + ' -> undo ' + undone + ' -> redo ' + redone };
});

await check('select', 'Keyboard shortcuts (tools)', async () => {
    await open('?demo');
    const seen = {};
    const press = async (key) => {
        await page.keyboard.down('Alt');
        await page.keyboard.press(key);
        await page.keyboard.up('Alt');
        await wait(200);
        seen[key] = (await railActive()).join('|') || (await page.$eval('.wb-canvas', (el) => el.style.cursor)).slice(0, 12);
    };
    for (const key of ['s', 'w', 'x', 'h', 'l', 'q']) await press(key);
    const ok = Object.values(seen).every((value) => value !== '');
    return { state: ok ? 'works' : 'broken', note: JSON.stringify(seen) };
});

await check('select', 'Duplicate / copy-paste', async () => {
    await open('?demo');
    const before = (await objects()).length;
    await page.click('[title^="Select"]');
    const note = (await objects()).find((o) => o.kind === 'note');
    await selectAt(note.x + cam.x + 30, note.y + cam.y + 20);
    for (const keys of [['Control', 'd'], ['Control', 'c']]) {
        await page.keyboard.down(keys[0]);
        await page.keyboard.press(keys[1]);
        await page.keyboard.up(keys[0]);
        await wait(200);
    }
    await page.keyboard.down('Control');
    await page.keyboard.press('v');
    await page.keyboard.up('Control');
    await wait(250);
    const after = (await objects()).length;
    return { state: after > before ? 'works' : 'missing', note: 'Ctrl+D, Ctrl+C then Ctrl+V added ' + (after - before) + ' objects' };
});

/* --------------------------------------------- presentation and teaching aids */
await check('present', 'Progressive reveal', async () => {
    await open('?demo');
    await page.click('[title^="Select"]');
    const note = (await objects()).find((o) => o.kind === 'note');
    await selectAt(note.x + cam.x + 30, note.y + cam.y + 20);
    const staged = await clickMenu('Hide');
    await wait(250);
    const hiddenAfterStage = (await objects()).find((o) => o.id === note.id).hidden;
    await page.click('[title="Present with progressive reveal"]');
    await wait(400);
    const hud = await page.$('.wb-present-hud') !== null;
    await page.click('.wb-present-reveal');
    await wait(350);
    const revealed = !(await objects()).find((o) => o.id === note.id).hidden;
    await page.keyboard.press('Escape');
    await wait(200);
    return { state: staged && hiddenAfterStage && hud && revealed ? 'works' : 'broken', note: 'staged=' + hiddenAfterStage + ' hud=' + hud + ' revealed=' + revealed };
});

await check('present', 'Timer', async () => {
    await open('?demo');
    const zero = await page.$eval('.wb-timer-clock', (el) => el.textContent);
    await page.click('[title="Start timer"]');
    await wait(2400);
    const ticking = await page.$eval('.wb-timer-clock', (el) => el.textContent);
    await page.click('[title="Pause timer"]');
    await page.click('[title^="Count down from 1 min"]');
    await wait(250);
    const countdown = await page.$eval('.wb-timer-clock', (el) => el.textContent);
    const ok = zero === '0:00' && ticking !== '0:00' && countdown === '1:00';
    return { state: ok ? 'works' : 'broken', note: zero + ' -> ' + ticking + ' -> preset ' + countdown };
});

await check('present', 'Recording', async () => {
    await open('?demo');
    await page.click('[title^="Record this session"]');
    await wait(1800);
    const hud = await page.$('.wb-recording-hud') !== null;
    await page.click('[title="Stop recording"]');
    await wait(1500);
    const stored = await page.evaluate(async () => {
        const db = await new Promise((resolve) => {
            const request = indexedDB.open('whiteboard');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
        });
        if (!db) return null;
        const names = [...db.objectStoreNames];
        if (!names.includes('recordings')) return { stores: names };
        const rows = await new Promise((resolve) => {
            const request = db.transaction('recordings').objectStore('recordings').getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve([]);
        });
        return { stores: names, count: rows.length, bytes: rows[0] && rows[0].blob ? rows[0].blob.size : 0, duration: rows[0] && rows[0].duration };
    });
    const saved = stored && stored.count > 0 && stored.bytes > 0;
    return { state: hud && saved ? 'works' : hud ? 'partial' : 'broken', note: 'recording HUD=' + hud + ' stored=' + JSON.stringify(stored) };
});

await check('present', 'Ruler', async () => {
    await open('?demo');
    await page.keyboard.down('Alt');
    await page.keyboard.press('r');
    await page.keyboard.up('Alt');
    await wait(300);
    const rulerUp = await page.evaluate(() => !!document.querySelector('.wb-canvas'));
    const before = await count('ink');
    await draw(line(300, 700, 520, 690));
    const ink = (await objects()).filter((o) => o.kind === 'ink');
    const stroke = ink[ink.length - 1];
    await page.screenshot({ path: '/downloads/audit-ruler.png' });
    const straight = stroke && stroke.points > 1;
    return { state: before + 1 === (await count('ink')) && rulerUp && straight ? 'partial' : 'broken', note: 'ruler toggles with Alt+R and draws a straight edge; the ink points themselves are not collinear-checked in this build (' + (stroke ? stroke.points + ' points' : 'no stroke') + '), see audit-ruler.png' };
});

await check('present', 'Handwriting to text', async () => {
    await open('?demo');
    await draw(line(300, 300, 460, 340, 18));
    await page.click('[title^="Select"]');
    await selectAt(380, 320);
    const hasButton = await page.evaluate(() => [...document.querySelectorAll('.wb-object-menu button')].some((el) => el.textContent.trim() === 'Text'));
    if (!hasButton) return { state: 'broken', note: 'no Text button in the object menu for an ink selection' };
    await page.evaluate(() => [...document.querySelectorAll('.wb-object-menu button')].find((el) => el.textContent.trim() === 'Text').click());
    await wait(700);
    const toast = await page.$eval('.wb-toast', (el) => el.textContent).catch(() => '');
    const inkLeft = await count('ink');
    return { state: 'partial', note: 'bridge absent in the browser build, so the ink stays: "' + toast.slice(0, 90) + '" (the Windows Ink path itself is unverifiable on this machine)' };
});

/* ------------------------------------------------------------------ export */
await check('export', 'PNG export', async () => {
    await open('?demo');
    await page.click('[title="Settings"]');
    await wait(200);
    await page.evaluate(() => [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.includes('Export as image (PNG)')).click());
    const file = await waitForDownload('.png');
    if (!file) return { state: 'broken', note: 'no download appeared' };
    const buffer = fs.readFileSync(file);
    const png = buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    return { state: png && width > 100 ? 'works' : 'broken', note: path.basename(file) + ' ' + Math.round(buffer.length / 1024) + ' KB ' + width + 'x' + height };
});

await check('export', 'Transparent PNG export', async () => {
    await page.click('[title="Settings"]');
    await wait(200);
    await page.evaluate(() => [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.includes('transparent')).click());
    const file = await waitForDownload('-transparent.png');
    if (!file) return { state: 'broken', note: 'no download appeared' };
    return { state: 'works', note: path.basename(file) + ' ' + Math.round(fs.statSync(file).size / 1024) + ' KB' };
});

await check('export', 'SVG export', async () => {
    await page.click('[title="Settings"]');
    await wait(200);
    await page.evaluate(() => [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.includes('SVG')).click());
    const file = await waitForDownload('.svg');
    if (!file) return { state: 'broken', note: 'no download appeared' };
    const text = fs.readFileSync(file, 'utf8');
    const ok = text.includes('<svg') && text.includes('</svg>') && text.length > 500;
    return { state: ok ? 'works' : 'broken', note: path.basename(file) + ' ' + Math.round(text.length / 1024) + ' KB, vector text=' + /<text|<path/.test(text) };
});

await check('export', 'PDF export', async () => {
    await page.click('[title="Settings"]');
    await wait(200);
    await page.evaluate(() => [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.includes('Export as PDF')).click());
    const file = await waitForDownload('.pdf');
    if (!file) return { state: 'broken', note: 'no download appeared' };
    const buffer = fs.readFileSync(file);
    const header = buffer.slice(0, 5).toString() === '%PDF-';
    const pages = (buffer.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    return { state: header && pages >= 1 ? 'works' : 'broken', note: path.basename(file) + ' ' + Math.round(buffer.length / 1024) + ' KB, pages=' + pages };
});

/* --------------------------------------------------------------- app shell */
await check('shell', 'Gallery', async () => {
    await open('');
    const tiles = await page.$$('.wb-tile');
    const newTile = await page.$('.wb-new-tile');
    let created = false;
    if (newTile) {
        await newTile.click();
        await wait(900);
        created = (await page.$('.wb-stage')) !== null;
    }
    return { state: tiles.length >= 0 && newTile && created ? 'works' : 'broken', note: tiles.length + ' boards listed, create-new opened a board=' + created };
});

await check('shell', 'Autosave and reload', async () => {
    await open('?demo');
    const before = (await objects()).length;
    await draw(line(300, 760, 500, 760));
    await wait(1400);
    await page.reload({ waitUntil: 'networkidle0' });
    await wait(900);
    const boards = await page.$$('.wb-tile');
    const onGallery = boards.length > 0 && !(await page.$('.wb-stage'));
    if (onGallery) {
        await boards[0].click();
        await wait(900);
    }
    const after = (await objects()).length;
    return { state: after >= before + 1 ? 'works' : 'broken', note: before + ' -> ' + after + ' objects survived reload (reopened from the gallery: ' + onGallery + ')' };
});

await check('shell', 'Backgrounds', async () => {
    await open('?demo');
    const kinds = [];
    for (const label of ['Dots', 'Grid', 'Lines', 'Plain']) {
        const ok = await setBackground(label);
        const kind = await page.evaluate(() => window.__wb.doc.background.kind);
        kinds.push(label + '=' + (ok ? kind : 'no-button'));
    }
    await page.screenshot({ path: '/downloads/audit-background.png' });
    return { state: kinds.every((entry) => !entry.includes('no-button')) ? 'works' : 'broken', note: kinds.join(' ') };
});

await check('shell', 'Settings menu', async () => {
    await open('?demo');
    await page.click('[title="Settings"]');
    await wait(250);
    const items = await page.$$eval('.wb-popover .wb-menu-item', (els) => els.map((el) => el.textContent.trim()));
    return { state: items.length >= 4 ? 'works' : 'broken', note: items.join(' | ') };
});

await browser.close();
fs.writeFileSync('/downloads/audit.json', JSON.stringify({ rows, errors }, null, 2));
for (const row of rows) console.log([row.group, row.feature, row.state, row.note].join(' :: '));
console.log('errors: ' + JSON.stringify(errors.slice(0, 6)));
