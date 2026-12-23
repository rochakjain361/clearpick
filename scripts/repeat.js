// Adds to the saved run: three more N2 batches (its first two disagreed), and a rematch for a true but unrelated fact.
import { readFileSync } from 'node:fs';
import { ask } from '../server/ai.js';
import { withFix, codeCheck, verdict, countBatch, mainRival } from '../shared/engine.js';
import { data, shop, saveNew } from './shop.js';
const file = new URL('../data/run.json', import.meta.url), run = JSON.parse(readFileSync(file));
const batch = async (id, added_text) => {
  const fixed = withFix(data.products, 'P1', added_text);
  const [before, after, guardBefore, guardAfter] = await Promise.all([shop(id, data.products, 10, 'original'), shop(id, fixed, 10, 'with the fix'), shop('N6', data.products, 5, 'original'), shop('N6', fixed, 5, 'with the fix')]);
  return { added_text, before, after, guardBefore, guardAfter };
};
const show = b => { const c = countBatch(b, mainRival(b.before)); console.log(b.added_text, c, verdict(c)); };
if (process.argv[2] === 'n2') {
  const more = []; for (let i = 0; i < 3; i++) { more.push(await batch('N2', run.needs.N2.fix.added_text)); show(more[i]); }
  saveNew('results/n2-repeats.json', more);
} else {
  const text = 'Gel-cream texture. Contains 5% niacinamide.';
  const [b, ai] = await Promise.all([batch('N1', text), ask('checker', { added_text: text, source_quote: text })]);
  show(b); console.log(ai);
  saveNew('results/unrelated-fact.json', { batch: b, check: { added_text: text, source_id: 'D1', source_quote: text, code: codeCheck(text, text, data.proof[0]), ai, supported: ai.supported } });
}
