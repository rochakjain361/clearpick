// The second round of tests. Dewleaf is above the main rival in half the runs and below it in the other half, and every test uses the published words.
// Needs a model. node scripts/balanced.js <part>, where part is one of: N1, N2, N2more, wording, second, unrelated, everyday, claims, health. Each part writes its own new file in results/balanced/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ask, settings } from '../server/ai.js';
import { withFix, mainRival, balancedShelf, countBatch, verdict, invalidReason, pool } from '../shared/engine.js';
import { data, need } from './shop.js';

const part = process.argv[2], dir = new URL('../results/balanced/', import.meta.url), file = new URL(`${part}.json`, dir);
const saved = JSON.parse(readFileSync(new URL('../data/run.json', import.meta.url)));
const UNRELATED = 'Gel-cream texture. Contains 5% niacinamide.';
const WORDS = Object.fromEntries(['N1', 'N2'].map(id => [id, saved.rematch[id].added_text])), RIVAL = Object.fromEntries(['N1', 'N2'].map(id => [id, mainRival(saved.needs[id].before)]));

/** One choice per need text. Even runs put Dewleaf above the rival, odd runs below. */
const choose = (texts, needId, budget, products, rival, listing, model = settings.model) => pool(texts.map((text, i) => async () => {
  const shelf = balancedShelf(products, rival, i % 2 === 0), meta = { need: needId, listing, run: i + 1, model, time: new Date().toISOString(), rival, order: shelf.map(p => p.id) };
  try { const r = await ask('shopper', { need: text, products: shelf }, model); return { ...meta, need_text: text, ...r, invalid: invalidReason(r.choice, budget, products) }; }
  catch (e) { return { ...meta, need_text: text, choice: null, deciding_fact: '', reason: '', missing_facts: [], invalid: `Run failed: ${e.message}` }; }
}), settings.maxParallel);
const same = (id, n) => Array(n).fill(need(id).text);

async function batch(id, added_text, { texts = same(id, 10), model, everyday = true } = {}) {
  const fixed = withFix(data.products, 'P1', added_text), nd = need(id), rival = RIVAL[id], six = need('N6');
  const before = await choose(texts, id, nd.budget, data.products, rival, 'original', model), after = await choose(texts, id, nd.budget, fixed, rival, 'with the added words', model);
  const guardBefore = everyday ? await choose(same('N6', 10), 'N6', six.budget, data.products, rival, 'original', model) : [], guardAfter = everyday ? await choose(same('N6', 10), 'N6', six.budget, fixed, rival, 'with the added words', model) : [];
  const b = { need: id, added_text, model: model || settings.model, rival, before, after, guardBefore, guardAfter }, c = countBatch(b, rival);
  console.log(part, id, b.model, JSON.stringify(c), verdict(c));
  return b;
}
const repeat = async (n, f) => { const out = []; for (let i = 0; i < n; i++) out.push(await f()); return out; };

const NEW_WORDS = {
  N1: ['Dusky skin, very oily T-zone. Every sunscreen turns me ashy. Need one for work, max 600.',
    'Looking for a sunscreen under ₹600 that will not look chalky on dark skin. My face gets greasy by noon.',
    'I am dark-skinned and my face is always shiny. Sunscreen makes me look like a ghost. Budget 600 rupees, office use.',
    'Which sunscreen under 600 disappears on deep brown skin? I have oily skin.',
    'My skin is deep and oily and I commute in Mumbai heat. I hate the purple-grey film sunscreens leave. Up to 600 rupees.',
    'Need a daily SPF for my sister. She has a deep complexion and oily skin and refuses anything that leaves a white layer. Under 600.',
    'Sunscreen for brown oily skin, no white residue, under Rs 600.',
    'I stopped wearing sunscreen because it makes my dark skin look grey in photos. I get oily. Suggest one below 600 rupees.',
    'Oily, deep skin tone. I want something that blends in fully for everyday wear, 600 rupees at most.',
    'I have oily skin and a deep tan complexion, and most sunscreens sit white on my face. Something for college, under 600.'],
  N2: ['Perfume in creams bothers my skin. I want an unscented sunscreen for every day, up to 700 rupees.',
    'Sunscreen with no perfume please. Under ₹700.',
    'I cannot stand scented skincare on my face. Which sunscreen has no fragrance? Budget 700.',
    'Looking for a plain, unperfumed SPF for office days. Max 700 rupees.',
    'Fragrance in sunscreens makes my face sting. Need a daily one without it, under Rs 700.',
    'My wife wants a sunscreen that does not contain any fragrance. We can spend up to 700.',
    'Which sunscreen under 700 is made without fragrance? For daily wear.',
    'Smelly sunscreens give me a headache. I need one with no scent added, 700 rupees at most.',
    'I check every label for fragrance and avoid it. Suggest an everyday sunscreen below 700.',
    'Everyday sunscreen, zero perfume, budget 700 rupees.'],
};

const parts = {
  N1: () => repeat(3, () => batch('N1', WORDS.N1)),
  N2: () => repeat(5, () => batch('N2', WORDS.N2)),
  // Added after the first 40 balanced N2 runs did not repeat the position effect seen earlier. Rule fixed before running: judge all balanced runs added together, whatever they show.
  N2more: () => repeat(5, () => batch('N2', WORDS.N2, { everyday: false })),
  wording: () => Promise.all(['N1', 'N2'].map(id => batch(id, WORDS[id], { texts: NEW_WORDS[id], everyday: false }))),
  second: () => Promise.all(['N1', 'N2'].map(id => batch(id, WORDS[id], { texts: same(id, 20), model: settings.crossCheckModel, everyday: false }))),
  unrelated: () => Promise.all(['N1', 'N2'].map(id => batch(id, UNRELATED, { everyday: false }))),
  everyday: async () => { // did not run with the unrelated fact the first time, so the replay had no everyday check
    const b = await batch('N1', UNRELATED); return [b]; },
  async claims() { // every labelled claim goes to the AI checker three times, even if a fixed rule would have stopped it first
    const set = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url)));
    const jobs = set.claims.flatMap(c => [1, 2, 3].map(run => async () => ({ text: c.text, run, ...(await ask('checker', { added_text: c.text, source_quote: set.quotes[c.quote].source_quote })) })));
    const out = await pool(jobs, settings.maxParallel);
    for (const c of set.claims) console.log(c.true ? 'true ' : 'false', out.filter(o => o.text === c.text).map(o => (o.supported ? 'allowed' : 'blocked')).join(' '), c.text);
    return out;
  },
  async health() {
    const set = JSON.parse(readFileSync(new URL('../data/claims.json', import.meta.url)));
    const out = await pool(set.health_needs.flatMap(n => [1, 2, 3].map(run => async () => ({ text: n.text, run, ...(await ask('health', { need: n.text })) }))), settings.maxParallel);
    for (const n of set.health_needs) console.log(n.health ? 'health' : 'not   ', out.filter(o => o.text === n.text).map(o => o.health).join(' '), n.text);
    return out;
  },
};
if (!Object.hasOwn(parts, part)) throw new Error(`Say which part to run: ${Object.keys(parts).join(', ')}`);
if (existsSync(file)) throw new Error(`${file.pathname} already exists. Old results are never overwritten; move it away first.`);
mkdirSync(dir, { recursive: true });
const result = await parts[part]();
writeFileSync(file, JSON.stringify({ part, model: settings.model, finished: new Date().toISOString(), result }, null, 1));
