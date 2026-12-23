// node scripts/render/render.cjs : needs a vite dev server on scripts/render (see README)
const { chromium } = require('playwright'); const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 720, height: 1100 } }); p.on('pageerror', e => console.log(e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
  await p.goto('http://localhost:5199/'); await p.waitForFunction('window.ready');
  for (const id of ['P1', 'P2', 'P3', 'P4', 'P5']) { await p.evaluate(i => draw(i), id); const png = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')); const f = path.join(__dirname, `../../web/public/packs/${id}`); fs.writeFileSync(f + '.png', Buffer.from(png.split(',')[1], 'base64')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f + '.png', '-vf', 'crop=480:955:120:112', '-c:v', 'libwebp', '-quality', '88', f + '.webp']); fs.rmSync(f + '.png'); }
  await b.close(); })();
