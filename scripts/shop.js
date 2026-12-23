import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ask, settings } from '../server/ai.js';
import { shuffle, invalidReason, pool } from '../shared/engine.js';

export const data = JSON.parse(readFileSync(new URL('../data/sample.json', import.meta.url)));
export const need = id => data.needs.find(n => n.id === id);

/** Saved results are evidence. A script may add a new file, never replace one. */
export function saveNew(path, value) {
  const file = new URL(`../${path}`, import.meta.url);
  if (existsSync(file)) throw new Error(`${path} already exists. Old results are never overwritten; move it away first.`);
  writeFileSync(file, JSON.stringify(value, null, 1));
}

/** n separate shopper choices, each a new conversation with a freshly shuffled shelf. Every run is kept, including failures. */
export function shop(needId, products, n, label, model = settings.model) {
  const nd = need(needId);
  return pool(Array.from({ length: n }, (_, i) => async () => {
    const shelf = shuffle(products), meta = { need: needId, listing: label, run: i + 1, model, time: new Date().toISOString(), order: shelf.map(p => p.id) };
    try {
      const r = await ask('shopper', { need: nd.text, products: shelf }, model);
      return { ...meta, ...r, invalid: invalidReason(r.choice, nd.budget, products) };
    } catch (e) { return { ...meta, choice: null, deciding_fact: '', reason: '', missing_facts: [], invalid: `Run failed: ${e.message}` }; }
  }), settings.maxParallel);
}
