import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1600, height: 1000, deviceScaleFactor: 1 } });
const p = await b.newPage();
await p.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(1200);
await p.evaluate(() => {
  const s = window.__wb;
  s.removeObjects(s.doc.objects.map(o => o.id));
  const id = () => Math.random().toString(36).slice(2, 10);
  const now = Date.now();
  const wave = (x0, y0, x1, y1, n) => Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 3) * 1.6, p: 0.5 + Math.sin(t * 9) * 0.18 };
  });
  s.addObjects([
    { id: id(), kind: 'text', x: 110, y: 78, w: 900, text: 'Photosynthesis, lesson 3', color: '#1f2933', fontSize: 32, bold: true, createdAt: now },
    { id: id(), kind: 'text', x: 110, y: 130, w: 900, text: 'What goes in, what comes out, and where it happens', color: '#5b6b7c', fontSize: 18, createdAt: now },
    { id: id(), kind: 'ink', tool: 'pen', color: '#1f6feb', size: 3, pressure: true, points: wave(112, 128, 640, 136, 46), createdAt: now },
    { id: id(), kind: 'note', x: 110, y: 200, w: 230, h: 165, color: '#fff3b8', text: 'Inputs\nlight\nCO2\nwater', createdAt: now },
    { id: id(), kind: 'note', x: 370, y: 200, w: 230, h: 165, color: '#d8f0d0', text: 'Outputs\nglucose\noxygen', createdAt: now },
    { id: id(), kind: 'note', x: 630, y: 200, w: 230, h: 165, color: '#cfe8fb', text: 'Where\nchloroplast\nthylakoid', createdAt: now },
    { id: id(), kind: 'quiz', x: 930, y: 190, w: 320, h: 230, question: 'Which gas does the plant take in?', answer: 'Carbon dioxide', createdAt: now },
    { id: id(), kind: 'badge', x: 88, y: 196, size: 26, color: '#1f6feb', createdAt: now },
    { id: id(), kind: 'badge', x: 348, y: 196, size: 26, color: '#1f6feb', createdAt: now },
    { id: id(), kind: 'badge', x: 608, y: 196, size: 26, color: '#1f6feb', createdAt: now },
    { id: id(), kind: 'shape', shape: 'arrow', x: 866, y: 300, w: 52, h: 2, stroke: '#8b98a5', fill: null, lineWidth: 2, createdAt: now },
    { id: id(), kind: 'reaction', reaction: 'star', x: 1290, y: 200, size: 38, createdAt: now },
    { id: id(), kind: 'ink', tool: 'highlighter', color: '#ffd93d', size: 20, pressure: false, points: wave(384, 250, 540, 250, 20), createdAt: now },
    { id: id(), kind: 'text', x: 110, y: 430, w: 780, text: 'Light reactions run in the thylakoid membrane.\nThe Calvin cycle runs in the stroma.', color: '#1f2933', fontSize: 20, bullet: true, createdAt: now },
    { id: id(), kind: 'shape', shape: 'ellipse', x: 930, y: 460, w: 320, h: 190, stroke: '#1f6feb', fill: null, lineWidth: 2, createdAt: now },
    { id: id(), kind: 'text', x: 960, y: 520, w: 270, text: 'Exit ticket:\nexplain the two stages in one line each', color: '#1f2933', fontSize: 18, createdAt: now },
  ]);
  s.setName('Photosynthesis, lesson 3');
});
await sleep(900);
await p.screenshot({ path: '/downloads/hero-board.png' });
console.log('hero written');
await b.close();
