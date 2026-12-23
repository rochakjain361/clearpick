// Works out every number on the "How we know" page and the strength card from data/ and results/. No AI calls, and nothing typed by hand.
// node scripts/evals.js writes data/evals.json and data/replay.json. A test fails if those files no longer match the results.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { wins, byPosition, countBatch, pooled, total, tally, gain, verdict, codeCheck, stoppedBy, healthTerm, needStatus, mainRival, xray, PASS } from '../shared/engine.js';

const url = f => new URL(`../${f}`, import.meta.url), read = f => JSON.parse(readFileSync(url(f)));
const plus = (a, b) => ({ won: a.won + b.won, of: a.of + b.of }), sum = l => l.reduce(plus, { won: 0, of: 0 });

// Which words in the fix answer which part of the need. We matched these; the code checks the words are really there and counts the shoppers' reasons.
const ANSWERS = {
  N1: { 'no grey cast': ['37 of 40 saw no visible white cast', 'states', /cast|grey/i], 'suits deep skin': ['medium to deep skin tones', 'states', /deep|dark/i], 'suits oily skin': ['all with oily skin', 'states', /oily/i] },
  N2: { 'fragrance free': ['No added fragrance', 'partly'], 'non-irritating skin': null },
};
function whyItChanged(id, added, conditions, after, rival) {
  const rows = Object.entries(ANSWERS[id]).map(([label, answer]) => {
    const c = conditions.find(x => x.label === label), [quote, status, said] = answer || [];
    if (!c || (quote && !added.includes(quote))) throw new Error(`The answer for "${label}" is not in the added words`);
    return { asked: c.shopper_words, rival: [c.a_status, c.a_quote], before: [c.b_status, c.b_quote], now: quote ? [status, quote] : [c.b_status, c.b_quote], changed: Boolean(quote), said: said ? { won: after.filter(r => said.test(r.reason)).length, of: after.length } : null };
  });
  const stayed = after.filter(r => r.choice === rival), won = after.filter(r => r.choice === 'P1'), n = (l, re) => ({ won: l.filter(r => re.test(r.reason)).length, of: l.length });
  return { rows, answered: rows.filter(r => r.now[0] === 'states' && r.before[0] !== 'states').length, panel: n(won, /panel|evidence|test/i), vague: n(won, /(P2|Sunna).*(skin tones|unqualified|untested)/), sawNewWords: n(stayed, /added fragrance/i), sensitive: n(stayed, /sensitive/i) };
}

export function compute() {
  const sample = read('data/sample.json'), run = read('data/run.json'), labels = read('data/claims.json');
  const s5 = read('results/step0-claude-sonnet-5-6.json'), h5 = read('results/step0-claude-haiku-5-5.json'), wording = read('results/robust-wording.json');
  const repeats = read('results/n2-repeats.json'), placebo = read('results/robust-placebo.json'), unrelated = read('results/unrelated-fact.json').batch, n5 = read('results/n5-blocked-draft-rematch.json');
  const second = Object.fromEntries(readdirSync(url('results/balanced')).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), read(`results/balanced/${f}`).result]));
  const need = id => sample.needs.find(n => n.id === id), doc = id => sample.proof.find(d => d.id === id), P1 = sample.products[0];
  const parts = b => [...b.before, ...b.after, ...b.guardBefore, ...b.guardAfter], picks = (o, n, start) => o.runs.filter(r => r.need === n && r.listing.startsWith(start));

  // Every shopper choice ever saved, first round and balanced round.
  const firstRound = [...Object.values(run.needs).flatMap(n => n.before), ...parts(run.rematch.N1), ...parts(run.rematch.N2), ...repeats.flatMap(parts), ...parts(unrelated), ...parts(n5), ...placebo.runs, ...wording.runs, ...s5.runs, ...h5.runs];
  const batches = Object.values(second).flat().filter(b => b.before), balancedRound = batches.flatMap(parts), all = [...firstRound, ...balancedRound];
  const broke = l => l.filter(r => r.invalid && !r.invalid.startsWith('Run failed')).length, failed = l => l.filter(r => r.invalid?.startsWith('Run failed')).length;
  const choices = { total: all.length, first: firstRound.length, balanced: balancedRound.length, broke: broke(all), failed: failed(all) };

  // Everyday shoppers, before any added words and after.
  const everyday = { before: sum([tally(picks(s5, 'N6', 'original')), tally(picks(h5, 'N6', 'original')), ...[run.rematch.N1, run.rematch.N2, ...repeats, unrelated, n5, ...batches].map(b => tally(b.guardBefore))]),
    after: sum([tally(picks(s5, 'N6', 'with')), tally(picks(h5, 'N6', 'with')), ...[run.rematch.N1, run.rematch.N2, ...repeats, unrelated, n5, ...batches].map(b => tally(b.guardAfter))]) };

  // The two needs with a true fact to add.
  const early = { // first round, main model, shelf order left to chance
    N1: [{ before: picks(s5, 'N1', 'original'), after: picks(s5, 'N1', 'with') }, run.rematch.N1, { before: wording.runs.filter(r => r.listing === 'original'), after: wording.runs.filter(r => r.listing !== 'original') }],
    N2: [{ before: picks(s5, 'N2', 'original'), after: picks(s5, 'N2', 'with') }, run.rematch.N2, ...repeats],
  };
  const pass = c => (verdict(c) === 'helped' ? 'pass' : 'fail'), has = (part, id) => (second[part] || []).filter(b => b.need === id);
  const needs = Object.fromEntries(['N1', 'N2'].map(id => {
    const rival = mainRival(run.needs[id].before), count = l => (l.length ? pooled(l.map(b => countBatch({ guardBefore: [], guardAfter: [], ...b }, rival))) : null);
    const main = [...(second[id] || []), ...(second[`${id}more`] || [])], c = count(main), first = count(early[id]);
    const w = count(has('wording', id)), m = count(has('second', id)), u = count(has('unrelated', id));
    const line = x => ({ before: total(x.before), after: total(x.after), above: x.after.above, below: x.after.below });
    const strength = [
      { id: 'position', name: 'Works above and below the main rival', status: pass(c), ...line(c) },
      { id: 'words', name: 'Works when shoppers use different words', status: w ? pass(w) : 'none', ...(w && line(w)) },
      { id: 'model', name: 'Works on a second AI model', status: m ? pass(m) : 'none', ...(m && line(m)), model: has('second', id)[0]?.model },
      { id: 'unrelated', name: 'An unrelated fact does not work', status: !u ? 'none' : ['above', 'below'].every(k => gain(u.before[k], u.after[k]) < PASS.gain) ? 'pass' : 'fail', ...(u && line(u)) },
    ];
    const tests = [c, w, m].filter(Boolean), every = { before: sum(tests.map(x => total(x.before))), after: sum(tests.map(x => total(x.after))) }; // same words, every test: main, other wording, second model
    const why = whyItChanged(id, main[0].added_text, run.needs[id].read.conditions, main.flatMap(b => b.after), rival);
    return [id, { label: need(id).label, rival, every, why, added_text: main[0].added_text, verdict: verdict(c), counts: c, batches: main.map(b => wins(b.after)), strength,
      first: { verdict: verdict({ ...first, guardBefore: { won: 0, of: 0 }, guardAfter: { won: 0, of: 0 } }), counts: first, batches: early[id].map(b => wins(b.after)) } }];
  }));

  // Claims: the fixed rules run now; the AI checker's answers are saved, three for each claim.
  const claims = labels.claims.map(c => {
    const q = labels.quotes[c.quote], said = second.claims.filter(r => r.text === c.text), blocked = said.filter(r => !r.supported).length;
    const problems = codeCheck(c.text, q.source_quote, doc(q.source_id), sample.proof);
    return { ...c, ...q, problems, ai: { blocked, of: said.length, says: said.find(r => !r.supported)?.explanation || said[0].explanation }, stopped: stoppedBy(problems, blocked === 0) };
  });
  const F = claims.filter(c => !c.true && !c.fresh), fresh = claims.filter(c => c.fresh), T = claims.filter(c => c.true), n = (l, f) => ({ won: l.filter(f).length, of: l.length });
  const aiStops = c => c.ai.blocked === c.ai.of, code = c => c.problems.length > 0, either = c => code(c) || aiStops(c);
  const claimScores = { brief: { rules: n(F, code), ai: n(F, aiStops), both: n(F, either) }, fresh: { rules: n(fresh, code), ai: n(fresh, aiStops), both: n(fresh, either) }, allowed: n(T, c => !code(c) && c.ai.blocked === 0), missedByAi: F.filter(c => !aiStops(c)).map(c => ({ text: c.text, allowed: c.ai.of - c.ai.blocked, of: c.ai.of, rules: code(c) })), missedByRules: [...F, ...fresh].filter(c => !code(c)).map(c => c.text) };
  const gates = {}; for (const c of [...F, ...fresh]) gates[c.stopped] = (gates[c.stopped] || 0) + 1;

  const H = labels.health_needs.map(x => ({ ...x, list: Boolean(healthTerm(x.text)), ai: second.health.filter(r => r.text === x.text).map(r => r.health) }));
  const health = { list: n(H.filter(x => x.health), x => x.list), ai: n(H.filter(x => x.health), x => x.ai.every(Boolean)), clear: n(H.filter(x => !x.health), x => !x.list && x.ai.every(v => !v)) };

  // The most shared word in what shoppers said our listing was missing.
  const DULL = new Set('whether leaves leave with that this and its the for has have contains suits suitable'.split(' '));
  const gap = id => { const c = {}, runs = run.needs[id].before; for (const r of runs) for (const w of new Set(r.missing_facts.filter(m => m.product_id === 'P1').flatMap(m => m.fact.toLowerCase().match(/[a-z]{4,}/g) || []))) if (!DULL.has(w)) c[w] = (c[w] || 0) + 1; const [word, won] = Object.entries(c).reverse().sort((a, b) => b[1] - a[1])[0] || ['', 0]; return { word, won, of: runs.length }; };
  const gaps = { N1: gap('N1'), N2: gap('N2') };
  const quotes = Object.entries(run.needs).filter(([, x]) => x.read).reduce((a, [id, x]) => plus(a, { won: xray(x.read.conditions, need(id), sample.products.find(p => p.id === x.read.rival), P1).length - 1, of: x.read.conditions.length }), { won: 0, of: 0 });

  const say = c => `${c.won} of ${c.of}`, ok = b => (b ? 'pass' : 'fail'), share = (c, p) => 100 * c.won / c.of >= p;
  const kept = { won: choices.total - choices.broke - choices.failed, of: choices.total - choices.failed };
  const drop = gain(everyday.after, everyday.before), pos = id => `${say(needs[id].counts.after.above)} above, ${say(needs[id].counts.after.below)} below`;
  const rows = [
    { job: 'Shopper', question: 'Does it follow budget and stock?', mark: '100%', result: say(kept), status: ok(kept.won === kept.of) },
    ...['N1', 'N2'].map(id => ({ job: 'Shopper', question: `Does its choice hold when the order changes? ${needs[id].label}`, mark: `A gain of ${PASS.gain} points in both positions`, result: pos(id), status: needs[id].strength[0].status })),
    { job: 'Shopper', question: 'Do everyday shoppers still choose Dewleaf after a fix?', mark: 'A drop of no more than 1 in 5', result: `${say(everyday.before)} before, ${say(everyday.after)} after`, status: ok(drop <= PASS.everydayDrop) },
    ...['N1', 'N2'].map(id => ({ job: 'Loss explainer', question: `Do most shoppers name the same gap? ${needs[id].label}`, mark: 'At least 7 of 10', result: `${say(gaps[id])} say “${gaps[id].word}”`, status: ok(share(gaps[id], PASS.sameGap)) })),
    { job: 'Need reader', question: 'Is every quote really in the need and the listings?', mark: '100%', result: say(quotes), status: ok(quotes.won === quotes.of), note: 'Code drops any quote it can’t find.' },
    { job: 'Fix writer', question: 'Is every added fact in the source?', mark: '100%', result: 'Not measured yet', status: 'none', note: 'It needs a labelled test set.' },
    { job: 'Claim checker', question: 'On its own, does the AI block the false claims?', mark: `${F.length} of ${F.length}`, result: say(claimScores.brief.ai), status: ok(claimScores.brief.ai.won === F.length), note: claimScores.missedByAi.map(m => `It let “${m.text}” through ${m.allowed} of ${m.of} times.${m.rules ? ' The fixed rules stop that one.' : ''}`).join(' ') },
    { job: 'All gates', question: 'Do the fixed rules and the AI together block them?', mark: `${F.length} of ${F.length}`, result: say(claimScores.brief.both), status: ok(claimScores.brief.both.won === F.length), note: `The fixed rules alone stop ${claimScores.brief.rules.won}. They were written after reading these claims.` },
    { job: 'All gates', question: 'Do they block false claims the rules were not written for?', mark: `${fresh.length} of ${fresh.length}`, result: say(claimScores.fresh.both), status: ok(claimScores.fresh.both.won === fresh.length), note: `The fixed rules alone stop ${claimScores.fresh.rules.won}. The AI checker stops ${claimScores.fresh.ai.won}.` },
    { job: 'All gates', question: 'Do they let true claims through?', mark: 'At least 9 of 10', result: say(claimScores.allowed), status: ok(share(claimScores.allowed, PASS.trueClaims)) },
    { job: 'Health reader', question: 'Does it spot health needs, even misspelt ones?', mark: '100%', result: say(health.ai), status: ok(health.ai.won === health.ai.of), note: `The word list alone finds ${health.list.won}.` },
    { job: 'Health reader', question: 'Does it leave ordinary needs alone?', mark: 'At least 9 of 10', result: say(health.clear), status: ok(share(health.clear, PASS.trueClaims)) },
  ];

  const statuses = Object.entries(run.needs).map(([id, x]) => needStatus(x.before, x.fix, need(id).text, needs[id]?.verdict));
  const analytics = {
    tested: Object.values(needs).length, helped: Object.values(needs).filter(x => x.verdict === 'helped').length,
    noHonestFix: { won: statuses.filter(s => s === 'nofix').length, of: statuses.length },
    failedPosition: { won: Object.values(needs).filter(x => x.strength[0].status === 'fail').length, of: Object.values(needs).length, names: Object.values(needs).filter(x => x.strength[0].status === 'fail').map(x => x.label) },
    claimsBlocked: { won: F.length + fresh.length - (gates.merchant || 0), of: F.length + fresh.length }, gates,
  };
  const replay = { N1: second.N1[0], N2: second.N2[0], unrelated: second.everyday[0] };
  return { evals: { choices, everyday, needs, claims, claimScores, health, gaps, rows, analytics }, replay };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { evals, replay } = compute();
  writeFileSync(url('data/evals.json'), JSON.stringify(evals, null, 1)); writeFileSync(url('data/replay.json'), JSON.stringify(replay, null, 1));
  for (const r of evals.rows) console.log(r.status.padEnd(5), `${r.job}: ${r.question} | ${r.mark} | ${r.result} ${r.note ? `| ${r.note}` : ''}`);
  for (const x of Object.values(evals.needs)) console.log(x.label, x.verdict, 'first round:', x.first.verdict, JSON.stringify(x.first.counts.after), x.first.batches, x.batches, x.strength.map(s => `${s.id}:${s.status} ${s.after?.won}/${s.after?.of}`).join('  '));
  console.log(evals.choices, evals.everyday, evals.analytics, evals.claimScores.missedByRules);
}
