// Makes the saved run the app replays. Every value comes from a real AI call or from the fixed rules in engine.js.
import { ask, settings } from '../server/ai.js';
import { withFix, wins, codeCheck, needStatus, verdict, countBatch, mainRival } from '../shared/engine.js';
import { data, shop, saveNew } from './shop.js';
const P1 = data.products[0], docs = data.proof, OVERCLAIM = 'Leaves zero white cast for everyone.';
const vet = async (added_text, source_quote, source_id) => {
  const code = codeCheck(added_text, source_quote, docs.find(d => d.id === source_id));
  const ai = await ask('checker', { added_text, source_quote });
  return { added_text, source_id, source_quote, code, ai, supported: ai.supported && !code.length };
};
const out = { recorded: new Date().toISOString(), model: settings.model, needs: {}, checks: [], rematch: {} };
for (const n of data.needs.filter(n => n.id !== 'N6')) {
  const before = await shop(n.id, data.products, 10, 'original');
  const why = await ask('explainer', { need: n.text, target: P1, proof: docs, runs: before });
  const fix = await ask('writer', { need: n.text, reason: why.likely_reason, target: P1, proof: docs });
  if (fix.status === 'fix') { const c = await vet(fix.added_text, fix.source_quote, fix.source_id); out.checks.push(c); fix.supported = c.supported; }
  out.needs[n.id] = { before, why, fix };
  console.log(n.id, wins(before), needStatus(before, fix, n.text), JSON.stringify(why), JSON.stringify(fix));
}
const f1 = out.needs.N1.fix;
if (f1.status === 'fix') out.checks.push(await vet(OVERCLAIM, f1.source_quote, f1.source_id));
console.log(JSON.stringify(out.checks.map(c => [c.added_text, c.supported, c.code, c.ai.explanation]), null, 1));
await Promise.all(Object.entries(out.needs).map(async ([id, { before, fix }]) => {
  if (needStatus(before, fix, data.needs.find(n => n.id === id).text) !== 'fix') return;
  const fixed = withFix(data.products, 'P1', fix.added_text);
  const r = { added_text: fix.added_text, before: await shop(id, data.products, 10, 'original'), after: await shop(id, fixed, 10, 'with the fix'),
    guardBefore: await shop('N6', data.products, 5, 'original'), guardAfter: await shop('N6', fixed, 5, 'with the fix') };
  out.rematch[id] = r;
  const c = countBatch(r, mainRival(r.before));
  console.log('rematch', id, c, verdict(c));
}));
saveNew('data/run.json', out);
