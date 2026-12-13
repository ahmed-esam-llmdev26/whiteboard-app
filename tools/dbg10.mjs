import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 } });
const page = await browser.newPage();
await page.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await wait(700);
// seed a board with two matching texts far apart
await page.evaluate(() => {
  const now = Date.now();
  window.__wb.replaceDoc({ id:'d1', name:'Biology lesson', createdAt:now, updatedAt:now, background:{kind:'grid',color:'#fff'},
    objects:[
      { id:'a', kind:'note', x:-420, y:-160, w:180, h:180, color:'#fff3b8', text:'Mitochondria is the powerhouse of the cell', createdAt:now },
      { id:'b', kind:'text', x:240, y:120, w:340, text:'Chloroplast captures light for photosynthesis', color:'#1b1b1b', fontSize:22, createdAt:now },
      { id:'c', kind:'note', x:-100, y:260, w:180, h:180, color:'#cfe8fb', text:'Cell wall gives the plant its shape', createdAt:now }
    ] });
});
await wait(500);
// save as template
const rail = async (label) => page.evaluate((wanted) => {
  const open = document.querySelector('.wb-create');
  if (!open) {
    const buttons = [...document.querySelectorAll('.wb-rail-btn')];
    const button = buttons.find((el) => (el.getAttribute('title') || '').toLowerCase().includes(wanted)) || buttons[buttons.length - 1];
    button?.click();
  }
  return true;
}, label);
await rail('create');
await wait(300);
await page.evaluate(() => [...document.querySelectorAll('.wb-create-item')].find((el) => el.textContent.trim().startsWith('Templates'))?.click());
await wait(400);
await page.click('.wb-template-input');
await page.keyboard.type('Biology lesson frame');
await page.evaluate(() => document.querySelector('.wb-template-save button').click());
await wait(900);
await page.screenshot({ path: '/downloads/templates-custom.png' });
// find
await page.evaluate(() => document.querySelector('.wb-modal .wb-icon-btn')?.click());
await wait(300);
await page.keyboard.down('Control'); await page.keyboard.press('f'); await page.keyboard.up('Control');
await wait(300);
await page.keyboard.type('light');
await wait(300);
await page.keyboard.press('Enter');
await wait(500);
await page.screenshot({ path: '/downloads/find-hit.png' });
console.log('done');
await browser.close();
