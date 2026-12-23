// node scripts/render/scene.cjs [passes] : renders the store, the shoppers and their standing spots (needs the vite server, see README)
const { chromium } = require('playwright'); const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '../../web/public/'), passes = Number(process.argv[2]) || 20; fs.mkdirSync(out + 'store', { recursive: true });
const save = (name, url, vf, q) => { const t = `${out}${name}.png`; fs.writeFileSync(t, Buffer.from(url.split(',')[1], 'base64')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', t, ...(vf ? ['-vf', vf] : []), '-c:v', 'libwebp', '-quality', q, `${out}${name}.webp`]); fs.rmSync(t); };
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const work = async list => { const p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto('http://localhost:5199/'); await p.waitForFunction('window.ready'); for (const f of list) await f(p); await p.close(); };
  const view = (v, lit) => p => p.evaluate(([v, l, n]) => scene(v, l, n), [v, lit, passes]).then(u => save(`store/${v}-${lit || 'off'}`, u, '', '86'));
  await Promise.all([work([view('hero', 'P2'), view('hero', 'P4')]), work([view('panel', null), view('panel', 'P1'), view('panel', 'P2'), view('panel', 'P4')]), work([async p => { for (let i = 0; i < 10; i++) save(`store/s${i}`, await p.evaluate(i => person(i), i), '', '88'); fs.writeFileSync(path.join(__dirname, '../../data/spots.json'), JSON.stringify({ panel: await p.evaluate(() => spots('panel')), hero: await p.evaluate(() => spots('hero')) })); }])]);
  await b.close(); })();
