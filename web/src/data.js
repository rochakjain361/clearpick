import sample from '../../data/sample.json';
import run from '../../data/run.json';
import evals from '../../data/evals.json';
import replay from '../../data/replay.json';
import { needStatus, wins, codeCheck, invalidReason, balancedShelf, mainRival } from '../../shared/engine.js';

export { sample, run, evals };
export const P1 = sample.products[0];
export const product = id => sample.products.find(p => p.id === id);
export const need = id => sample.needs.find(n => n.id === id);
export const doc = id => sample.proof.find(d => d.id === id);

/** Sample only: the short product words an AI would send ACE for each need. ACE's docs say to pass these, not the shopper's sentence. */
export const SEARCHES = { N1: 'sunscreen oily skin', N2: 'sunscreen fragrance free', N3: 'water resistant sunscreen', N4: 'sunscreen', N5: 'sunscreen' };

const order = { fix: 0, position: 1, unclear: 1, hurts: 1, nofix: 2, winning: 3 };
export const needs = sample.needs.filter(n => run.needs[n.id]).map(n => {
  const r = run.needs[n.id];
  return { ...n, ...r, won: wins(r.before), rival: mainRival(r.before), status: needStatus(r.before, r.fix, n.text, evals.needs[n.id]?.verdict) };
}).sort((a, b) => order[a.status] - order[b.status] || a.won - b.won || a.id.localeCompare(b.id));

/** Rivals are never named on screen. */
const rivals = sample.products.slice(1).flatMap(p => [p.title.replace(/ SPF.*/, ''), p.brand, p.id]).sort((a, b) => b.length - a.length);
export const mask = t => t.replace(new RegExp(`\\b(${rivals.join('|')})\\b(?:'s)?`, 'g'), 'another brand').replace(/\bP1\b(?:'s)?/g, 'Dewleaf').replace(/\banother brand \(another brand\)/g, 'another brand').replace(/^another/, 'Another').replace(/(\. )another/g, '$1Another');

/** The gap the shoppers named most often for our product. Counted in code. */
export function namedGap(runs) {
  const facts = runs.flatMap(r => r.missing_facts.filter(m => m.product_id === 'P1').slice(0, 1).map(m => m.fact));
  const count = facts.reduce((m, f) => m.set(f, (m.get(f) || 0) + 1), new Map());
  return { text: [...count].sort((a, b) => b[1] - a[1])[0]?.[0] || '', runs: facts.length };
}
export const topChoice = runs => { const c = {}; for (const r of runs) c[r.choice] = (c[r.choice] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; };

const post = async (path, body) => {
  const r = await fetch(`api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'The server did not answer');
  return j;
};
/** A static copy (GitHub Pages) has no server, so it never asks for one. */
export const health = async () => import.meta.env.VITE_STATIC ? null : fetch('api/health').then(r => (r.ok ? r.json() : null)).catch(() => null);

const wait = ms => new Promise(r => setTimeout(r, ms));
const same = (a, b) => a.trim() === b.trim();

/** Check a wording. Fixed rules first, then the AI checker (live) or its saved answer (recorded). */
export async function checkClaim({ added_text, source_id, source_quote }, live) {
  if (live) return post('check', { added_text, source_id, source_quote });
  await wait(350);
  const code = codeCheck(added_text, source_quote, doc(source_id), sample.proof);
  const saved = [...run.checks, run.unrelated.check].find(c => same(c.added_text, added_text) && c.source_id === source_id);
  if (code.length || saved) return { code, ai: saved?.ai || null, supported: !code.length && Boolean(saved?.supported) };
  return { code, ai: null, supported: false, offline: true };
}
export const draftFix = (needId) => post('fix', { needId });

/** The saved rematch for exactly these words, if there is one. */
export const savedRematch = (needId, text) => [replay[needId], needId === 'N1' ? replay.unrelated : null].find(b => b && same(b.added_text, text)) || null;

/** One shopper choice from the server. `above` says whether our product is listed above the main rival. A failed call is kept and shown as an invalid run. */
export async function liveShopper(needId, added_text, rival, above) {
  const nd = need(needId), shelf = balancedShelf(sample.products, rival, above).map(p => p.id);
  try { const r = await post('shop', { needId, added_text, order: shelf }); return { ...r, order: shelf, invalid: invalidReason(r.choice, nd.budget, sample.products) }; }
  catch (e) { return { choice: null, reason: '', deciding_fact: '', missing_facts: [], order: shelf, invalid: `Run failed: ${e.message}` }; }
}

const KEY = 'clearpick-log';
export const log = {
  async read(server) { if (server) return fetch('api/decisions').then(r => r.json()).catch(() => []); try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } },
  async add(server, entry) { if (server) return post('decisions', entry); const all = [...await log.read(false), { ...entry, time: new Date().toISOString() }]; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private window: kept on screen only */ } return all; },
  async clear(server) { if (server) await post('reset', {}); try { localStorage.removeItem(KEY); } catch { /* private window */ } },
};
export const day = iso => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
