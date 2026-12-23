// Serves the built app and a small API. Prompts are built here from fixed sample data, so the browser can't send its own.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ask, provider, settings } from './ai.js';
import { withFix, codeCheck, healthTerm, turnedDown, OUTCOMES, P1_ID } from '../shared/engine.js';

const root = fileURLToPath(new URL('../dist/', import.meta.url)), logFile = process.env.CLEARPICK_LOG ? pathToFileURL(process.env.CLEARPICK_LOG) : new URL('../results/decisions.json', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const data = read('sample'), saved = read('run'), target = data.products.find(p => p.id === P1_ID);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const SAFE = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const approved = new Set(); // wordings that passed both checks in this process; nothing else can be tested
class Refuse extends Error { constructor(status, message) { super(message); this.status = status; } }
const text = (v, max) => { if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Refuse(400, 'That text is empty or too long.'); return v; };
const needOf = id => data.needs.find(n => n.id === id) || (() => { throw new Refuse(400, 'Unknown need.'); })();

let writing = Promise.resolve();
const decisions = () => readFile(logFile, 'utf8').then(JSON.parse).catch(() => []);

const api = {
  async check(b) {
    const added = text(b.added_text, 300), quote = text(b.source_quote, 600), code = codeCheck(added, quote, data.proof.find(d => d.id === b.source_id), data.proof);
    if (code.length) return { code, ai: null, supported: false };
    const ai = await ask('checker', { added_text: added, source_quote: quote });
    if (ai.supported) approved.add(added);
    return { code, ai, supported: ai.supported };
  },
  async fix(b) {
    const n = needOf(b.needId); if (healthTerm(n.text) || (await ask('health', { need: n.text })).health) throw new Refuse(403, 'This need is about health, so no fix is offered.'); // word list first, then AI: either can stop it
    return ask('writer', { need: n.text, reason: saved.needs[n.id]?.why.likely_reason || '', target, proof: data.proof, avoid: turnedDown(await decisions(), n.label) });
  },
  async shop(b) {
    const n = needOf(b.needId), added = b.added_text ? text(b.added_text, 300) : '';
    if (added && !approved.has(added)) throw new Refuse(403, 'These words have not passed the source check, so they can’t be tested.');
    if (!Array.isArray(b.order) || [...b.order].sort().join() !== data.products.map(p => p.id).sort().join()) throw new Refuse(400, 'Bad product order.');
    const shelf = added ? withFix(data.products, P1_ID, added) : data.products;
    return ask('shopper', { need: n.text, products: b.order.map(id => shelf.find(p => p.id === id)) });
  },
  decisions(b) {
    if (!['Published', 'Rejected', 'Undone', 'Outcome'].includes(b.decision) || (b.decision === 'Outcome' && !Object.values(OUTCOMES).includes(b.reason))) throw new Refuse(400, 'Unknown decision.');
    const entry = { time: new Date().toISOString(), decision: b.decision, reason: String(b.reason || '').slice(0, 200) };
    for (const k of ['need', 'words', 'source', 'test']) entry[k] = text(b[k], 300);
    const job = writing.then(async () => { const all = [...await decisions(), entry].slice(-200); await writeFile(logFile, JSON.stringify(all, null, 1)); return all; });
    writing = job.catch(() => {}); return job;
  },
  reset() { // Start over: clears the merchant's own decisions, never the saved test results
    const job = writing.then(async () => { await writeFile(logFile, '[]'); return []; });
    writing = job.catch(() => {}); return job;
  },
};

const body = req => new Promise((ok, fail) => { let s = ''; req.on('data', d => { s += d; if (s.length > 10000) { fail(new Refuse(413, 'Too much data.')); req.destroy(); } }); req.on('end', () => { try { const v = JSON.parse(s); if (!v || typeof v !== 'object') throw 0; ok(v); } catch { fail(new Refuse(400, 'Bad request.')); } }); req.on('error', fail); });
const json = (res, status, v) => { res.writeHead(status, { ...SAFE, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(v)); };

// Rough limit so a public demo can't run up the model bill.
const hits = new Map();
const limited = ip => { const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 60000); h.push(now); hits.set(ip, h); return h.length > 120; };

export const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  try {
    if (pathname === '/api/health' && req.method === 'GET') return json(res, 200, { model: provider ? settings.model : null });
    if (pathname === '/api/decisions' && req.method === 'GET') return json(res, 200, await decisions());
    if (pathname.startsWith('/api/')) {
      const name = pathname.slice(5);
      if (req.method !== 'POST' || !Object.hasOwn(api, name)) throw new Refuse(404, 'Not found.');
      if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new Refuse(415, 'Send JSON.'); // also stops cross-site form posts
      if (limited(req.socket.remoteAddress)) throw new Refuse(429, 'Too many requests. Wait a minute.');
      return json(res, 200, await api[name](await body(req)));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Refuse(405, 'Not allowed.');
    const file = normalize(join(root, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Refuse(404, 'Not found.');
    const buf = await readFile(file).catch(() => { throw new Refuse(404, 'Not found.'); });
    res.writeHead(200, { ...SAFE, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }); res.end(req.method === 'HEAD' ? undefined : buf);
  } catch (e) {
    if (!(e instanceof Refuse) && !(e instanceof URIError)) console.error(e.message);
    if (!res.headersSent) json(res, e.status || (e instanceof URIError ? 400 : 502), { error: e instanceof Refuse ? e.message : 'The AI call failed. Try again, or use the saved run.' });
  }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || settings.port, host = process.env.HOST || '127.0.0.1';
  server.listen(port, host, () => console.log(`ClearPick on http://${host}:${port}  ${provider ? `live model: ${settings.model}` : 'no model connected, saved run only'}`));
}
