import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox','--disable-gpu','--hide-scrollbars'], defaultViewport: { width: 1600, height: 1000, deviceScaleFactor: 1 } });
const p = await b.newPage();
await p.goto('http://localhost:4173/?demo', { waitUntil: 'networkidle0' });
await sleep(1200);
const cam = await p.evaluate(() => window.__wbCamera());
console.log('camera', JSON.stringify(cam));
const out = await p.evaluate((cam) => {
  const s = window.__wb;
  s.removeObjects(s.doc.objects.map(o => o.id));
  const z = cam.zoom || 1, TOP = 42;
  const X = (sx) => (sx - cam.x) / z;
  const Y = (sy) => (sy - TOP - cam.y) / z;
  const S = (v) => v / z;
  const id = () => Math.random().toString(36).slice(2, 10);
  const now = Date.now();
  const wave = (x0, y0, x1, y1, n, amp) => Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return { x: X(x0 + (x1 - x0) * t), y: Y(y0 + (y1 - y0) * t + Math.sin(t * Math.PI * 4) * amp), p: 0.5 + Math.sin(t * 9) * 0.15 };
  });
  s.addObjects([
    { id: id(), kind: 'text', x: X(110), y: Y(84), w: S(900), text: 'Photosynthesis, lesson 3', color: '#1f2933', fontSize: S(34), bold: true, createdAt: now },
    { id: id(), kind: 'text', x: X(110), y: Y(138), w: S(900), text: 'What goes in, what comes out, and where it happens', color: '#5b6b7c', fontSize: S(18), createdAt: now },
    { id: id(), kind: 'ink', tool: 'pen', color: '#1f6feb', size: S(3), pressure: true, points: wave(112, 184, 690, 186, 50, 1.4), createdAt: now },
    { id: id(), kind: 'note', x: X(110), y: Y(220), w: S(230), h: S(160), color: '#fff3b8', text: 'Inputs\nlight\nCO2\nwater', createdAt: now },
    { id: id(), kind: 'note', x: X(370), y: Y(220), w: S(230), h: S(160), color: '#d8f0d0', text: 'Outputs\nglucose\noxygen', createdAt: now },
    { id: id(), kind: 'note', x: X(630), y: Y(220), w: S(230), h: S(160), color: '#cfe8fb', text: 'Where\nchloroplast\nthylakoid', createdAt: now },
    { id: id(), kind: 'badge', x: X(88), y: Y(214), size: S(26), color: '#1f6feb', createdAt: now },
    { id: id(), kind: 'badge', x: X(348), y: Y(214), size: S(26), color: '#1f6feb', createdAt: now },
    { id: id(), kind: 'badge', x: X(608), y: Y(214), size: S(26), color: '#1f6feb', createdAt: now },
    { id: id(), kind: 'shape', shape: 'arrow', x: X(866), y: Y(300), w: S(50), h: S(2), stroke: '#8b98a5', fill: null, lineWidth: S(2), createdAt: now },
    { id: id(), kind: 'quiz', x: X(932), y: Y(214), w: S(320), h: S(230), question: 'Which gas does the plant take in?', answer: 'Carbon dioxide', createdAt: now },
    { id: id(), kind: 'reaction', reaction: 'star', x: X(1290), y: Y(220), size: S(38), createdAt: now },
    { id: id(), kind: 'text', x: X(110), y: Y(430), w: S(780), text: 'Light reactions run in the thylakoid membrane.\nThe Calvin cycle runs in the stroma.', color: '#1f2933', fontSize: S(20), bullet: true, createdAt: now },
    { id: id(), kind: 'shape', shape: 'ellipse', x: X(932), y: Y(486), w: S(320), h: S(190), stroke: '#1f6feb', fill: null, lineWidth: S(2), createdAt: now },
    { id: id(), kind: 'text', x: X(962), y: Y(540), w: S(270), text: 'Exit ticket:\nexplain both stages in one line each', color: '#1f2933', fontSize: S(18), createdAt: now },
  ]);
  s.setName('Photosynthesis, lesson 3');
  return s.doc.objects.length;
}, cam);
console.log('objects', out);
await sleep(900);
await p.screenshot({ path: '/downloads/hero-board.png' });
await b.close();
