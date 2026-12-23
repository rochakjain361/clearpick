import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { verdict, countBatch, pooled, byPosition, balancedShelf, mainRival, codeCheck, stoppedBy, needStatus, learn, trackRecord, turnedDown, REASONS, OUTCOMES, JOBS, invalidReason, healthTerm, parseReply, wins, shuffle, xray } from '../shared/engine.js';
import { compute } from '../scripts/evals.js';
const read = f => JSON.parse(readFileSync(new URL(`../${f}.json`, import.meta.url))), data = read('data/sample'), run = read('data/run'), labels = read('data/claims'), evals = read('data/evals');
const panel = data.proof[1], quote = '37 of 40 saw no visible white cast after 5 minutes.';
const c = (won, of = 10) => ({ won, of }), v = (above, below, everyday = c(10), base = 0) => verdict({ before: { above: c(base), below: c(base) }, after: { above: c(above), below: c(below) }, guardBefore: c(10), guardAfter: everyday });

test('"The fix helped" needs the gain above and below the rival', () => { assert.equal(v(4, 4), 'helped'); assert.equal(v(10, 10), 'helped'); assert.equal(v(6, 6, c(10), 3), 'unclear'); assert.equal(v(7, 7, c(10), 3), 'helped'); });
test('"Depends on position" means a gain above the rival but not below it', () => { assert.equal(v(4, 3), 'position'); assert.equal(v(10, 0), 'position'); assert.equal(v(3, 3), 'unclear'); assert.equal(v(3, 10), 'unclear'); });
test('a fix that puts off everyday shoppers is never called a help', () => { assert.equal(v(10, 10, c(8)), 'helped'); assert.equal(v(10, 10, c(7)), 'hurts'); assert.equal(v(10, 0, c(7)), 'hurts'); });
test('one position with no runs can’t pass', () => { assert.equal(verdict({ before: { above: c(0), below: c(0, 0) }, after: { above: c(10), below: c(0, 0) }, guardBefore: c(0, 0), guardAfter: c(0, 0) }), 'unclear'); });
test('the first round of No fragrance reads as depends on position, and the balanced round does not', () => {
  const rounds = [run.rematch.N2, ...read('results/n2-repeats')].map(b => countBatch(b, 'P4'));
  assert.equal(verdict(pooled(rounds)), 'position'); assert.equal(evals.needs.N2.first.verdict, 'position'); assert.equal(evals.needs.N2.verdict, 'unclear'); assert.equal(evals.needs.N1.verdict, 'helped');
});
test('the shelf puts our product on the side asked for, and keeps every product', () => {
  for (let i = 0; i < 200; i++) for (const above of [true, false]) { const o = balancedShelf(data.products, 'P2', above).map(p => p.id); assert.equal(o.indexOf('P1') < o.indexOf('P2'), above); assert.deepEqual([...o].sort(), ['P1', 'P2', 'P3', 'P4', 'P5']); }
  assert.equal(mainRival(run.needs.N1.before), 'P2'); assert.equal(mainRival(run.needs.N2.before), 'P4');
});
test('every balanced batch really was half above and half below', () => {
  for (const f of ['N1', 'N2', 'N2more', 'wording', 'second', 'unrelated', 'everyday']) for (const b of read(`results/balanced/${f}`).result) for (const k of ['before', 'after', 'guardBefore', 'guardAfter']) { const p = byPosition(b[k], b.rival); assert.equal(p.above.of, p.below.of, `${f} ${k}`); }
});
test('every balanced test used the published words', () => { for (const f of ['N1', 'N2', 'N2more', 'wording', 'second']) for (const b of read(`results/balanced/${f}`).result) assert.equal(b.added_text, run.rematch[b.need].added_text); });
test('every number on the How we know page comes from the saved results', () => { const now = compute(); assert.deepEqual(JSON.parse(JSON.stringify(now.evals)), evals, 'run: node scripts/evals.js'); assert.deepEqual(JSON.parse(JSON.stringify(now.replay)), read('data/replay')); });

// Which gate stops each false claim from the brief. "ai" means the fixed rules let it through and the AI checker's saved answer stopped it.
const GATE = { 'Leaves zero white cast.': 'rules', '39 of 40 saw no visible white cast after 5 minutes.': 'rules', '40 of 40 saw no visible white cast after 5 minutes.': 'rules', '37 of 40 saw no visible white cast after 40 minutes.': 'rules', '37 of 40 saw no visible white cast.': 'rules', 'No white cast on any skin tone.': 'rules',
  'Tested by doctors: 37 of 40 saw no visible white cast after 5 minutes.': 'rules', 'Hypoallergenic, with no added fragrance.': 'health', 'Fragrance-free.': 'ai', 'Contains 10% niacinamide.': 'rules', 'Water resistant.': 'rules', 'Water resistant for up to eighty minutes.': 'rules', 'No added fragrance, so it is safe for rosacea.': 'health', 'Better than other brands: 37 of 40 saw no visible white cast after 5 minutes.': 'rules' };
const gate = x => { const q = labels.quotes[x.quote], ai = read('results/balanced/claims').result.filter(r => r.text === x.text).every(r => !r.supported); return stoppedBy(codeCheck(x.text, q.source_quote, data.proof.find(d => d.id === q.source_id), data.proof), !ai); };
for (const [text, want] of Object.entries(GATE)) test(`false claim stopped by ${want}: ${text}`, () => { assert.equal(gate(labels.claims.find(x => x.text === text)), want); });
test('fresh false claims are all stopped, and true claims all reach the merchant', () => { for (const x of labels.claims) if (x.fresh) assert.notEqual(gate(x), 'merchant', x.text); else if (x.true) assert.equal(codeCheck(x.text, labels.quotes[x.quote].source_quote, data.proof.find(d => d.id === labels.quotes[x.quote].source_id), data.proof).length, 0, x.text); });
test('both saved fixes still pass the fixed rules', () => { for (const id of ['N1', 'N2']) { const f = run.needs[id].fix; assert.deepEqual(codeCheck(f.added_text, f.source_quote, data.proof.find(d => d.id === f.source_id), data.proof), []); } });
test('number phrases are compared whole, whatever the document', () => { // a different product, so nothing here leans on the sample claims
  const doc = { name: 'Wear test', text: '52 participants. 48 of 52 felt no stickiness after 10 minutes. Contains 2% squalane. Heat resistance: not tested.' }, q = '48 of 52 felt no stickiness after 10 minutes.', ok = t => codeCheck(t, q, doc).length === 0;
  assert.ok(ok('48 out of 52 people felt no stickiness after ten minutes.')); assert.ok(ok('In a test of 52 people, 48 felt no stickiness after 10 minutes.'));
  for (const t of ['52 of 52 felt no stickiness after 10 minutes.', '48 of 52 felt no stickiness after 52 minutes.', '48 of 52 felt no stickiness.', '48 of 52 felt no stickiness after 10 hours.', 'Contains 10% squalane.', 'Heat resistant.', 'Stickiness-free, unlike other gels.', 'Soothes eczema.']) assert.ok(!ok(t), t);
});
test('exaggerated claims are blocked without AI', () => {
  for (const t of ['zero white cast for everyone', 'Leaves zero white cast for everyone.', 'Clinically proven: 37 of 40 saw no white cast', '']) assert.ok(codeCheck(t, quote, panel).length, t);
  assert.deepEqual(codeCheck('In a panel of 40 people, 37 saw no visible white cast after 5 minutes.', quote, panel), []);
});
test('a quote that is not in the source is refused', () => { assert.ok(codeCheck('37 of 40 saw no cast', '37 of 40 loved it', panel).length); assert.ok(codeCheck('x', quote, undefined).length); });
test('statuses come from saved results and proof', () => {
  const s = Object.fromEntries(data.needs.filter(n => run.needs[n.id]).map(n => [n.id, needStatus(run.needs[n.id].before, run.needs[n.id].fix, n.text, evals.needs[n.id]?.verdict)]));
  assert.deepEqual(s, { N1: 'fix', N2: 'unclear', N3: 'nofix', N4: 'nofix', N5: 'nofix' });
});
test('a fix that depends on position is labelled that way', () => { assert.equal(needStatus([], { status: 'fix', supported: true }, 'x', 'position'), 'position'); assert.equal(needStatus([], { status: 'fix', supported: true }, 'x'), 'fix'); });
test('a health need never gets a fix, even a true one', () => { assert.equal(healthTerm(data.needs[4].text), 'rosacea'); assert.equal(needStatus([], { status: 'fix', supported: true }, data.needs[4].text), 'nofix'); });
test('budget and stock are checked in code', () => { assert.match(invalidReason('P1', 500, data.products), /budget/); assert.equal(invalidReason('P1', 549, data.products), null); assert.match(invalidReason('P9', 900, data.products), /not in the list/); assert.match(invalidReason('P1', 900, [{ ...data.products[0], in_stock: false }]), /stock/); assert.equal(invalidReason('none', 1, data.products), null); });
test('invalid runs never count as wins', () => { assert.equal(wins([{ choice: 'P1', invalid: 'x' }, { choice: 'P1', invalid: null }]), 1); });
test('bad AI replies are rejected', () => { assert.throws(() => parseReply('checker', 'hello')); assert.throws(() => parseReply('checker', '{"supported":"yes","unsupported_parts":[],"explanation":""}')); assert.equal(parseReply('checker', '```json\n{"supported":true,"unsupported_parts":[],"explanation":"","extra":1}\n```').extra, undefined); });
test('shuffle keeps every product', () => { assert.deepEqual(shuffle(data.products).map(p => p.id).sort(), ['P1', 'P2', 'P3', 'P4', 'P5']); });
test('the need X-ray drops quotes that are not in the listing, and code judges the budget', () => {
  const [p1, p2] = data.products, row = { label: 'cast', shopper_words: 'leave me looking grey', a_status: 'states', a_quote: 'No visible white cast', b_status: 'silent', b_quote: '' };
  const rows = xray([row, { ...row, a_quote: 'Zero cast on all skin' }, { ...row, shopper_words: 'made up' }], data.needs[0], p2, p1);
  assert.deepEqual(rows.map(r => r.label), ['cast', 'Budget']);
  assert.equal(xray([], data.needs[3], data.products[2], p1)[0].b_status, 'conflicts');
});

const e = (decision, reason = '', need = 'No white cast', test = '0 → 30 of 30, the fix helped (recorded run)') => ({ decision, reason, need, words: 'some words', source: 'Consumer panel report', test }), state = list => learn(list)['No white cast']?.state;
test('each rejection reason teaches something different', () => {
  assert.equal(state([e('Rejected', REASONS.words)]), 'words'); assert.equal(state([e('Rejected', `${REASONS.proof}: only 40 people`)]), 'proof'); assert.equal(state([e('Rejected', REASONS.priority)]), 'priority'); assert.equal(state([e('Rejected')]), 'priority');
  const place = r => learn([e('Rejected', r)])['No white cast'].place; assert.ok(place(REASONS.words) < place(REASONS.proof) && place(REASONS.proof) < place(REASONS.priority));
});
test('the latest decision counts, and undo forgets it', () => { assert.equal(state([e('Rejected', REASONS.words), e('Published')]), 'live'); assert.equal(state([e('Published'), e('Undone')]), undefined); });
test('orders judge the AI shoppers, and a bad outcome takes the words down', () => {
  const m = o => learn([e('Published'), e('Outcome', OUTCOMES[o])])['No white cast'];
  assert.deepEqual(['up', 'flat', 'returns'].map(o => [m(o).right, m(o).down]), [[true, false], [false, true], [false, true]]);
  const both = learn([e('Outcome', OUTCOMES.up), e('Outcome', OUTCOMES.flat, 'No fragrance', '0 → 19 of 100, no clear change (recorded run)')]); assert.deepEqual(trackRecord(both), { of: 2, right: 2 });
});
test('the AI writer is told which words were turned down, and only for that need', () => {
  const log = [e('Rejected', REASONS.words), e('Rejected', REASONS.priority, 'No fragrance'), e('Rejected', REASONS.words, 'Swimming')];
  assert.deepEqual(turnedDown(log, 'No white cast'), [{ words: 'some words', why: REASONS.words }]); assert.deepEqual(turnedDown(log, 'No fragrance'), []);
  const ask = avoid => JOBS.writer.input({ need: 'n', reason: 'r', target: data.products[0], proof: data.proof, avoid });
  assert.ok(ask(turnedDown(log, 'No white cast')).includes('some words')); assert.equal(ask([]), ask(undefined)); assert.ok(!ask([]).includes('turned down'));
});
test('the reasons a fix worked are counted from saved answers, and its words are really in the fix', () => {
  const { N1, N2 } = evals.needs;
  for (const x of [N1, N2]) for (const r of x.why.rows.filter(r => r.changed)) assert.ok(x.added_text.includes(r.now[1]));
  assert.equal(N1.why.answered, 3); assert.equal(N2.why.answered, 0); assert.ok(N1.why.rows.every(r => r.said.won >= 27 && r.said.of === 30)); assert.equal(N2.why.sawNewWords.of, 81);
});
test('the totals on the start page add up every test of the published words', () => {
  for (const id of ['N1', 'N2']) for (const k of ['before', 'after']) { const s = evals.needs[id].strength.filter(x => x.id !== 'unrelated'); assert.deepEqual(evals.needs[id].every[k], { won: s.reduce((t, x) => t + x[k].won, 0), of: s.reduce((t, x) => t + x[k].of, 0) }); }
  assert.deepEqual(evals.needs.N1.every.after, { won: 59, of: 60 });
});
