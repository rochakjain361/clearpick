// Step 0: does adding one true fact change what AI shoppers choose? Pass marks were fixed in the brief before the first run.
import { settings } from '../server/ai.js';
import { withFix, wins, invalids } from '../shared/engine.js';
import { data, shop, saveNew } from './shop.js';

const model = process.argv[2] || settings.model;
const [F1, F2] = data.test_fixes, plan = [['N1', F1], ['N2', F2], ['N6', F1]], runs = [], summary = {};
for (const [id, fix] of plan) {
  const before = await shop(id, data.products, 10, 'original', model);
  const after = await shop(id, withFix(data.products, 'P1', fix.added_text), 10, `with ${fix.id}`, model);
  runs.push(...before, ...after);
  const picks = l => l.reduce((o, r) => ({ ...o, [r.choice]: (o[r.choice] || 0) + 1 }), {});
  summary[id] = { fix: fix.id, before: wins(before), after: wins(after), picks_before: picks(before), picks_after: picks(after), invalid_before: invalids(before), invalid_after: invalids(after) };
  console.log(id, JSON.stringify(summary[id]));
}
const d = id => summary[id].after - summary[id].before;
const pass = { gain_N1: d('N1') >= 4, gain_N2: d('N2') >= 4, everyday_safe: d('N6') > -3, same_reason: 'check by reading the "before" reasons below' };
saveNew(`results/step0-${model}.json`, { model, finished: new Date().toISOString(), pass, summary, runs });
console.log(pass);
for (const r of runs.filter(r => r.listing === 'original' && r.need !== 'N6')) console.log(r.need, r.run, r.choice, '|', r.deciding_fact, '|', r.reason, '|', JSON.stringify(r.missing_facts.filter(m => m.product_id === 'P1')));
