// Reads each need line by line against the top rival and our listing, and saves it into the run.
import { readFileSync } from 'node:fs';
import { ask } from '../server/ai.js';
import { xray } from '../shared/engine.js';
import { data, need, saveNew } from './shop.js';
const file = new URL('../data/run.json', import.meta.url), run = JSON.parse(readFileSync(file)), get = id => data.products.find(p => p.id === id);
await Promise.all(Object.entries(run.needs).map(async ([id, n]) => {
  const count = {}; for (const r of n.before) count[r.choice] = (count[r.choice] || 0) + 1;
  const rival = get(Object.entries(count).sort((a, b) => b[1] - a[1])[0][0]); if (!rival || rival.id === 'P1') return;
  n.read = { rival: rival.id, ...(await ask('reader', { need: need(id).text, a: rival, b: get('P1') })) };
  console.log(id, rival.id, n.read.conditions.length, '\n' + xray(n.read.conditions, need(id), rival, get('P1')).map(r => `  ${r.label} | ${r.shopper_words} | ${r.a_status}: ${r.a_quote} | ${r.b_status}: ${r.b_quote}`).join('\n'));
}));
saveNew('data/run.json', run); // refuses while the saved run is there
