import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => {
  window.__spoken = [];
  const speak = window.speechSynthesis && window.speechSynthesis.speak.bind(window.speechSynthesis);
  if (window.speechSynthesis) {
    window.speechSynthesis.speak = (utterance) => { window.__spoken.push(utterance.text); if (speak) { try { speak(utterance); } catch { /* headless has no voices */ } } };
  }
});
const logs = [];
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
await page.evaluate(() => {
  const now = Date.now();
  window.__wb.replaceDoc({ id:'r', name:'Read', createdAt:now, updatedAt:now, background:{kind:'dot',color:'#fff'}, objects:[
    { id:'t', kind:'text', x:-200, y:-260, w:360, text:'Photosynthesis', color:'#1b1b1b', fontSize:24, createdAt:now },
    { id:'n1', kind:'note', x:-200, y:-160, w:180, h:180, color:'#fff3b8', text:'Plants use light', createdAt:now },
    { id:'n2', kind:'note', x:40, y:-160, w:180, h:180, color:'#cfe8fb', text:'Chlorophyll is green', createdAt:now },
    { id:'q', kind:'quiz', x:-200, y:60, w:300, h:200, question:'Where does it happen?', answer:'In the chloroplast', revealed:false, color:'#f2f6fb', createdAt:now },
    { id:'h', kind:'note', x:300, y:300, w:180, h:180, color:'#e6e6e6', text:'Hidden text', hidden:true, createdAt:now }
  ] });
});
await wait(500);
await page.evaluate(() => document.querySelector('[title="Settings"]').click());
await wait(300);
const items = await page.$$eval('.wb-popover .wb-menu-item', (els) => els.map((el) => el.textContent.trim()));
const clicked = await page.evaluate(() => {
  const hit = [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.trim() === 'Read the board aloud');
  if (!hit) return false;
  hit.click();
  return true;
});
await wait(900);
const spoken = await page.evaluate(() => window.__spoken);
// stop
await page.evaluate(() => document.querySelector('[title="Settings"]').click());
await wait(300);
const stopLabel = await page.$$eval('.wb-popover .wb-menu-item', (els) => els.map((el) => el.textContent.trim()).find((t) => t.includes('reading')));
console.log(JSON.stringify({ logs, items, clicked, spoken, stopLabel }, null, 2));
await browser.close();
