import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
const out = {};
await page.evaluate(() => { const now = Date.now(); window.__wb.replaceDoc({ id:'q', name:'Quiz', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[] }); });
await wait(400);
// create a quiz card from the panel
await page.evaluate(() => { const rail = [...document.querySelectorAll('.wb-rail-btn')]; (rail.find((el) => (el.getAttribute('title')||'').toLowerCase().includes('create')) || rail[rail.length-1]).click(); });
await wait(300);
await page.evaluate(() => [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().endsWith('Quiz'))?.click());
await wait(500);
const quiz = await page.evaluate(() => window.__wb.doc.objects[0]);
out.created = quiz ? { kind: quiz.kind, question: quiz.question, answer: quiz.answer, revealed: !!quiz.revealed, x: quiz.x, y: quiz.y, w: quiz.w, h: quiz.h } : null;
const f = await page.evaluate(() => { const c = window.__wbCamera(); const r = document.querySelector('.wb-canvas').getBoundingClientRect(); return { x: c.x + r.left, y: c.y + r.top }; });
const px = (bx, by) => [Math.round(bx + f.x), Math.round(by + f.y)];
await page.screenshot({ path: '/downloads/quiz-hidden.png' });

// click the footer to reveal
await page.click('[title^="Select"]');
await page.mouse.click(...px(quiz.x + quiz.w / 2, quiz.y + quiz.h - 16));
await wait(400);
out.afterFooterClick = await page.evaluate(() => !!window.__wb.doc.objects[0].revealed);
await page.screenshot({ path: '/downloads/quiz-revealed.png' });

// click again to hide
await page.mouse.click(...px(quiz.x + quiz.w / 2, quiz.y + quiz.h - 16));
await wait(400);
out.afterSecondClick = await page.evaluate(() => !!window.__wb.doc.objects[0].revealed);

// edit the question by double-clicking the top half
await page.evaluate(({ x, y }) => {
  const canvas = document.querySelector('.wb-canvas');
  canvas.dispatchEvent(new MouseEvent('dblclick', { clientX: x, clientY: y, bubbles: true }));
}, { x: px(quiz.x + 60, quiz.y + 30)[0], y: px(quiz.x + 60, quiz.y + 30)[1] });
await wait(400);
const editor = await page.$('.wb-text-editor');
if (editor) {
  await editor.click({ clickCount: 3 });
  await page.keyboard.type('What does the chloroplast absorb?');
  await page.keyboard.press('Escape');
  await wait(400);
}
out.questionEdited = await page.evaluate(() => window.__wb.doc.objects[0].question);

// edit the answer by double-clicking the lower half
await page.evaluate(({ x, y }) => {
  const canvas = document.querySelector('.wb-canvas');
  canvas.dispatchEvent(new MouseEvent('dblclick', { clientX: x, clientY: y, bubbles: true }));
}, { x: px(quiz.x + 60, quiz.y + quiz.h * 0.8)[0], y: px(quiz.x + 60, quiz.y + quiz.h * 0.8)[1] });
await wait(400);
const editor2 = await page.$('.wb-text-editor');
if (editor2) {
  await editor2.click({ clickCount: 3 });
  await page.keyboard.type('Red and blue light');
  await page.keyboard.press('Escape');
  await wait(400);
}
out.answerEdited = await page.evaluate(() => window.__wb.doc.objects[0].answer);
await page.screenshot({ path: '/downloads/quiz-final.png' });
out.logs = logs;
console.log(JSON.stringify(out, null, 2));
await browser.close();
