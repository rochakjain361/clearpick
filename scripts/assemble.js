// Folds the follow-up tests in results/ into the saved run. No AI calls: it only moves and counts saved results.
import { readFileSync } from 'node:fs';
import { wins } from '../shared/engine.js';
import { saveNew } from './shop.js';
const url = f => new URL(`../${f}`, import.meta.url), read = f => JSON.parse(readFileSync(url(f)));
const run = read('data/run.json'), step0 = read('results/step0-claude-sonnet-5-6.json'), second = read('results/step0-claude-haiku-5-5.json');
const placebo = read('results/robust-placebo.json'), wording = read('results/robust-wording.json'), unrelated = read('results/unrelated-fact.json');
const s0 = (n, l) => step0.runs.filter(r => r.need === n && r.listing === l);
const count = b => ({ before: wins(b.before), after: wins(b.after), guardBefore: wins(b.guardBefore), guardAfter: wins(b.guardAfter) });
run.batches = { // same words, tested again. Step 0 did not run an everyday check for N2, so its guard is left out.
  N2: [{ ...count(run.rematch.N2), from: 'This run' }, { before: wins(s0('N2', 'original')), after: wins(s0('N2', 'with F2')), guardBefore: 0, guardAfter: 0, from: 'First test' },
    ...read('results/n2-repeats.json').map((b, i) => ({ ...count(b), from: `Repeat ${i + 1}` }))],
};
run.unrelated = unrelated;
run.evidence = {
  placebo: { before: 0, after: placebo.wins, text: placebo.added_text },
  wording: { before: wording.before, after: wording.after },
  second: { before: second.summary.N1.before, after: second.summary.N1.after, model: second.model },
};
run.evidence.placebo.before = wins(unrelated.batch.before);
saveNew('data/run.json', run); // refuses while the saved run is there
console.log(run.batches.N2.map(b => b.after), run.evidence);
