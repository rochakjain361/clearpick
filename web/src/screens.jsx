import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Alert, Button, Badge, TextArea, TextInput, Spinner } from '@razorpay/blade/components';
import { learn, trackRecord, REASONS, OUTCOMES, wins, verdict, countBatch, total, PASS, TESTABLE, VERDICTS, healthTerm, pool, xray } from '../../shared/engine.js';
import { SEARCHES, sample, run, evals, P1, product, doc, needs, mask, namedGap, topChoice, checkClaim, draftFix, savedRematch, liveShopper } from './data.js';
import { Shelf, Opening } from './Shelf.jsx';
import { ShopperPanel } from './ShopperPanel.jsx';
import { StatusBadge, Pips, Mark, Listing, Actions, Back, Why, Check, Did } from './ui.jsx';

/** The list reacts to what the merchant already decided: live fixes are being measured, rejected ones drop down. */
export function rank(entries) {
  const memory = learn(entries), place = n => n.past?.place ?? (n.status === 'fix' ? 0 : TESTABLE.includes(n.status) ? 2 : 3);
  return needs.map(n => ({ ...n, past: memory[n.label] })).sort((a, b) => place(a) - place(b));
}
/** What ACE can see, step by step. The counts are this prototype's own AI shoppers, not store traffic. */
const visits = needs.reduce((t, n) => ({ of: t.of + n.before.length, won: t.won + n.won }), { of: 0, won: 0 });
const Journey = () => (<section className="journey"><h2>Where Asha loses the sale</h2>
  <ol><li><b>Found</b><span>An AI searches ACE and Dewleaf is in the results</span></li>
    <li><b>Opened</b><span>The AI opens Dewleaf’s details</span><strong>{visits.of} of {visits.of}</strong></li>
    <li className="lost"><b>Picked</b><span>Dewleaf goes into the cart</span><strong>{visits.won} of {visits.of}</strong><em>ClearPick works here</em></li>
    <li><b>Paid</b><span>The shopper pays by UPI</span></li></ol>
  <p>{visits.of} sample visits by AI shoppers in this prototype, not real store traffic. If a product is never found, that is a different problem. Razorpay’s Cart Recovery agent helps once a cart exists; ClearPick would start one step earlier.</p></section>);
export function MissedNeeds({ open, entries, startOver }) {
  const list = rank(entries), top = list.find(n => n.status === 'fix' && (!n.past || n.past.state === 'words')) || list[0], changed = list.some(n => n.past), lessons = list.filter(n => n.past?.lesson);
  return (<>
    <div className="stage hero"><Opening key={top.id} runs={top.before} /><div className="wrap">
      <div className="say">
        <h1>AI looked at Dewleaf, then bought another brand</h1>
        <p className="intro">Asha’s skincare brand just joined Razorpay ACE, so AI assistants can sell it. Some open her product but pick a rival. Nobody tells her why.</p>
        <blockquote>“{top.text}”</blockquote>
        <p>Ten AI shoppers with this need read all five listings. <b>{top.won === 0 ? 'None' : top.won} of them chose Dewleaf.</b></p>
        <Button size="large" onClick={() => open(top.id)}>See why we lost</Button>
      </div>
    </div></div>
    <div className="wrap page">
      <Journey />
      <dl className="basics">
        <div><dt>The signal</dt><dd>An AI opened Dewleaf’s details, but another brand went into the cart. ACE has a separate step for each. Joining them up would need Razorpay.</dd></div>
        <div><dt>Why AI</dt><dd>ACE sees short search words, not the chat. So AI shoppers with likely needs replay the choice to find which one was lost.</dd></div>
        <div><dt>Today</dt><dd>Asha has to guess: cut the price, buy more ads or rewrite the listing. This is our assumption, still to check with merchants.</dd></div>
        <div><dt>What it’s worth</dt><dd>Each extra order is worth <b>₹{P1.price}</b>. ClearPick doesn’t guess how many you’ll win.</dd></div>
      </dl>
      <div className="listhead"><h2>Five likely needs we tested, most fixable first</h2>{changed && <p>Reordered using your decisions.</p>}{entries.length > 0 && <Button size="small" variant="tertiary" onClick={startOver}>Start over</Button>}</div>
      {lessons.length > 0 && <section className="learned" aria-live="polite"><h3>What ClearPick learned from you</h3><ul>{lessons.map(n => <li key={n.id}><b>{n.label}</b>{n.past.lesson}</li>)}</ul></section>}
      <ul className="needs">{list.map(n => <li key={n.id}><button type="button" onClick={() => open(n.id)}>
        <strong>{n.label}</strong><span className="quote">{n.text}</span>
        <span className="score"><Pips won={n.won} /><b>{n.won} of 10</b></span>{n.past ? <Badge size="medium" color={n.past.color}>{n.past.badge}</Badge> : <StatusBadge status={n.status} />}<span className="go" aria-hidden="true">›</span></button></li>)}</ul>
    </div></>);
}

const Shopper = ({ n }) => <div className="shopper"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#1566f1" /><circle cx="24" cy="19" r="8" fill="#fff" /><path d="M9 41a15 12 0 0 1 30 0A24 24 0 0 1 9 41" fill="#fff" /></svg><p><span>An AI shopper with this need</span>“{n.text}”</p></div>;

const Reasons = ({ n }) => <details className="reasons"><summary>Read all {n.before.length} shoppers’ reasons</summary><ol>{n.before.map(r => <li key={r.run}>{r.invalid || mask(r.reason)}</li>)}</ol></details>;

const SAY = { states: 'Says it', partly: 'Only partly', silent: 'Not mentioned', conflicts: 'Doesn’t fit' };
const Cell = ({ who, status, quote }) => <div className={`cell ${status}`}><span className="who">{who}</span><b>{SAY[status]}</b>{quote && <q>{mask(quote)}</q>}</div>;
/** What the shopper asked for, line by line, against both listings. */
function XRay({ n }) {
  if (!n.read) return null;
  const rows = xray(n.read.conditions, n, product(n.read.rival), P1);
  return (<section className="xray"><header><h2>Need X-ray</h2><p>AI reads the need line by line. Code checks that every quote is really there.</p></header>
    <div className="xr head" aria-hidden="true"><span>The shopper asked for</span><span>Another brand</span><span>Dewleaf</span></div>
    {rows.map((r, i) => <motion.div key={r.label} className={`xr${r.a_status === 'states' && r.b_status !== 'states' ? ' key' : ''}`} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.12 }}>
      <p>“{r.shopper_words}”</p><Cell who="Another brand" status={r.a_status} quote={r.a_quote} /><Cell who="Dewleaf" status={r.b_status} quote={r.b_quote} /></motion.div>)}
  </section>);
}

export function LossReplay({ n, next, back }) {
  const winner = product(topChoice(n.before)), gap = namedGap(n.before), fact = n.before.find(r => r.choice === winner.id).deciding_fact;
  return (<div className="wrap page">
    <h1>Why the shopper chose another brand</h1>
    <Why>{n.id === 'N1' ? 'Dewleaf had the right product. Its listing left out one fact.' : 'You can’t fix a loss you can’t see. This shows the one fact the listing left out.'}</Why>
    <Shopper n={n} />
    <Did ai="played ten shoppers, compared the listings and explained the loss" code="checked budget, stock and every quote, and counted the choices" />
    <section className="sees"><div><h2>What ACE sees</h2><p>Search: “{SEARCHES[n.id]}”, up to ₹{n.budget}</p><p>Dewleaf: details opened, not picked</p></div><div><h2>What ClearPick adds</h2><p>The full need above, played by AI shoppers who compare all five listings and say why they chose.</p></div><small>The search is a sample. ACE’s public docs say an AI sends product words, not the shopper’s sentence.</small></section>
    <div className="versus">
      <Listing p={winner} name="Another brand" tag={`Chosen ${n.before.filter(r => r.choice === winner.id).length} of 10 times`} tone="won"
        footer={<p className="note good">This line seemed to decide it.</p>}><Mark text={winner.description} part={fact} className="key" /></Listing>
      <Listing p={P1} name="Dewleaf Daily Sunscreen" tag={`Chosen ${n.won} of 10 times`} tone="lost"
        footer={<motion.p className="gap" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}><b>Missing from the listing</b>{gap.text}</motion.p>}>{P1.description}</Listing>
    </div>
    <XRay n={n} />
    <div className="likely"><Badge color="notice">Likely reason. Not tested yet.</Badge><p>{mask(n.why.likely_reason)}</p><small>{gap.runs} of {n.before.length} shoppers said this fact was missing. Counted in code from their answers.</small><Reasons n={n} /></div>
    <Actions><Button size="large" onClick={next}>Find a true fact</Button><Back onClick={back} /></Actions>
  </div>);
}

const cause = n => healthTerm(n.text) ? 'health' : P1.price > n.budget ? 'price' : 'untested';
export function NoFix({ n, back }) {
  const c = cause(n), tests = doc('D3'), line = tests.text.split(/(?<=\.) /).find(l => (c === 'health' ? l.toLowerCase().includes(healthTerm(n.text)) : l === n.fix.source_quote)) || '';
  const draft = n.fix.status === 'fix' ? n.fix.added_text : '';
  const why = { health: ['There is no proof for this shopper', `The brand has not tested the product for ${healthTerm(n.text)}, so ClearPick blocks the claim.`], price: ['The price is over this shopper’s budget', `Dewleaf costs ₹${P1.price}. This shopper has ₹${n.budget}. No wording changes that.`], untested: ['Nobody has tested this yet', 'The listing can’t promise something the brand hasn’t tested.'] }[c];
  const todo = { health: ['Leave the listing as it is for this need.', 'Get the product tested for this condition before saying anything about it.'], price: ['Let this sale go. A discount would cut the margin on every order.', 'Spend the effort on needs where Dewleaf fits the budget.'], untested: ['Get the product tested for water resistance.', 'If it passes, come back with the report and ClearPick will draft the line.'] }[c];
  return (<div className="wrap page">
    <h1>No honest fix</h1>
    <Why>If the brand can’t prove it, we block it. A lost sale is better than a false claim.</Why>
    <Shopper n={n} />
    <div className="nofix">
      <section className="stamp"><span>No honest fix</span><h2>{why[0]}</h2><p>{why[1]}</p><p className="score"><Pips won={n.won} /> Dewleaf chosen {n.won} of 10 times</p></section>
      {c === 'price' ? <section className="budget" aria-label={`Budget ₹${n.budget}, price ₹${P1.price}`}><div><span>Budget</span><i style={{ width: `${n.budget / P1.price * 100}%` }} /><b>₹{n.budget}</b></div><div className="over"><span>Dewleaf</span><i style={{ width: '100%' }} /><b>₹{P1.price}</b></div></section>
        : <section className="paper"><h3>{tests.name}</h3><p><Mark text={tests.text} part={line} className="limit" /></p></section>}
      {draft && <Alert isFullWidth isDismissible={false} color="negative" title={`Blocked: the AI drafted “${draft}”`} description={`The words are true. But shown to someone who asked about ${healthTerm(n.text)}, they suggest the product suits that condition. A fixed health rule stops it.`} />}
      {c === 'untested' && <XRay n={n} />}
      <section className="todo"><h2>What you could do</h2><ul>{todo.map(t => <li key={t}>{t}</li>)}</ul><Reasons n={n} /></section>
    </div>
    <Actions><Button size="large" onClick={back}>Back to missed needs</Button></Actions>
  </div>);
}

export function OneFactFix({ n, live, past, fix, setFix, next, reject, back }) {
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const src = doc(fix.source_id), dirty = fix.added_text !== fix.checkedText, ok = !dirty && fix.check?.supported;
  const over = n.id === 'N1' ? 'Leaves zero white cast for everyone.' : '100% fragrance-free and safe for everyone.';
  const check = async f => { setBusy('Checking every claim against the source'); setErr(''); setFix(f); try { const c = await checkClaim(f, live); setFix({ ...f, check: c, checkedText: f.added_text }); } catch (e) { setErr(e.message); } setBusy(''); };
  const original = { ...n.fix };
  const redraft = async () => { setBusy('Writing the smallest true addition'); setErr(''); try { const f = await draftFix(n.id); if (f.status !== 'fix') throw new Error(f.explanation); await check(f); } catch (e) { setErr(e.message); setBusy(''); } };
  const c = fix.check;
  return (<div className="wrap page">
    <h1>One true fact to add</h1>
    <Why>We don’t write better marketing. We add one fact the brand can prove.</Why>
    <p className="lede">{n.fix.explanation}</p>
    <Did ai="found the proof, wrote the sentence and checked the claim" code="matched the quote word for word and blocks claims the proof doesn’t support" you="edit, test or reject" />
    {past?.words === fix.added_text && ['words', 'proof', 'flat', 'returns'].includes(past.state) && <Alert isFullWidth isDismissible={false} color="notice" title="ClearPick remembers these words" description={`${past.outcome ? 'Example outcome' : 'You rejected them'}: ${past.reason}. Change the words, or go on if you’ve changed your mind.`} />}
    <div className="fixgrid">
      <Listing p={P1} name="Original listing" tone="plain">{P1.description}</Listing>
      <Listing p={P1} name="Proposed listing" tone="new">{P1.description} <mark className={ok ? 'add' : dirty ? 'pend' : 'stop'}>{fix.added_text}</mark></Listing>
      <section className="paper"><h3>{src.name}</h3><p><Mark text={src.text} part={fix.source_quote} className="proof" /></p><small>From Dewleaf’s own documents</small></section>
    </div>
    <div className="editor">
      <TextArea label="Words to add" value={fix.added_text} maxCharacters={300} numberOfLines={2} onChange={({ value }) => setFix({ ...fix, added_text: value })} />
      <div className="try"><span>Try</span>
        <Button size="small" variant="secondary" onClick={() => check({ ...original, added_text: over })}>An exaggerated claim</Button>
        {n.id === 'N1' && <Button size="small" variant="secondary" onClick={() => check(run.unrelated.check)}>A true but unrelated fact</Button>}
        {fix.added_text !== original.added_text && <Button size="small" variant="tertiary" onClick={() => check(original)}>Go back to the AI draft</Button>}
        {live && <Button size="small" variant="tertiary" onClick={redraft}>Draft it again</Button>}</div>
      <div className="verdict" aria-live="polite">
        {busy ? <p className="busy"><Spinner accessibilityLabel={busy} /> {busy}</p>
          : err ? <Alert isFullWidth isDismissible={false} color="negative" title="That didn’t work" description={err} />
          : dirty ? <Alert isFullWidth isDismissible={false} color="notice" description="You changed the words. Check them against the source before testing." />
          : ok ? <Alert isFullWidth isDismissible={false} color="positive" title="Supported by the source" description={`The quoted line appears word for word in the ${src.name.toLowerCase()}, and a separate AI check agrees.`} />
          : <Alert isFullWidth isDismissible={false} color="negative" title="Test blocked. The source doesn’t support this." description={c?.offline ? 'These words passed the fixed rules, but the AI check needs a live connection. The saved run can only test the wordings it recorded.' : [c.code.map(x => x.why).join(' '), c.ai && !c.ai.supported && c.ai.explanation].filter(Boolean).join(' ')} />}
      </div>
    </div>
    <Actions>
      {dirty ? <Button size="large" isDisabled={!!busy} onClick={() => check(fix)}>Check these words</Button> : <Button size="large" isDisabled={!ok || !!busy} onClick={next}>Test again</Button>}
      <Button size="large" variant="secondary" onClick={reject}>Reject this fix</Button><Back onClick={back} />
    </Actions>
  </div>);
}

const EXPLAIN = {
  helped: 'More shoppers chose Dewleaf once they could read this fact, and everyday shoppers still choose it.',
  hurts: 'Fewer everyday shoppers chose Dewleaf with this line in the listing.',
  position: 'The words helped only when Dewleaf was listed above its main rival. That could be luck of the list, not the fact.',
  unclear: 'Adding these words did not change enough choices to count.',
};
const of = c => `${c.won} of ${c.of}`;
/** A new wording, or a live run, has only its own batch to go on. The other three checks were not run on it. */
const strengthOf = c => [{ id: 'position', name: 'Works above and below the main rival', status: verdict(c) === 'helped' ? 'pass' : 'fail', after: total(c.after), above: c.after.above, below: c.after.below },
  ...['Works when shoppers use different words', 'Works on a second AI model', 'An unrelated fact does not work'].map((name, i) => ({ id: `x${i}`, name, status: 'none' }))];
const Strength = ({ list }) => <div className="strength"><h2>We tried to break this result</h2><ul>{list.map(s => <li key={s.id} className={s.status}><Check status={s.status} /><b>{s.name}</b>
  <span>{s.status === 'none' ? 'No run with these words yet' : s.id === 'unrelated' ? `${of(s.after)} chose Dewleaf` : <><i>{of(s.above)} above</i><i>{of(s.below)} below</i></>}</span></li>)}</ul>
  <small>Pass means a gain of {PASS.gain} points or more in both list positions. For the last check, it means no such gain.</small></div>;
/** The first round against the balanced round: how the finding changed once list order was controlled. */
const Rounds = ({ all }) => <div className="rounds"><h3>What looked like a win, and what it became</h3>
  {[['First round, order left to chance', all.first.counts.after], ['Balanced round, half above and half below', all.counts.after]].map(([name, a]) => <div key={name} className="round"><b>{name}</b>
    {['above', 'below'].map(k => <p key={k}><span>{k === 'above' ? 'Above the rival' : 'Below the rival'}</span><i><em style={{ width: `${100 * a[k].won / a[k].of}%` }} /><u style={{ left: `${PASS.gain}%` }} /></i><strong>{of(a[k])}</strong></p>)}</div>)}
  <small>The line marks the {PASS.gain}-point pass mark. Before the fix, every one of these was 0.</small></div>;
/** Marks every phrase in `parts` inside `text`. */
const Marks = ({ text, parts }) => { const at = parts.map(p => [text.indexOf(p), p]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]); let from = 0; const out = []; for (const [i, p] of at) { out.push(text.slice(from, i), <mark key={i}>{p}</mark>); from = i + p.length; } return <>{out}{text.slice(from)}</>; };
/** Why the same small change did, or didn't, move the choice. Every count comes from the shoppers' saved reasons. */
function WhyItChanged({ n, all }) {
  const w = all.why, helped = all.verdict === 'helped', plain = all.strength.find(s => s.id === 'unrelated').after;
  const facts = helped ? [[of(w.panel), 'pointed to the panel test as their reason.'], [of(w.vague), 'said the other brand doesn’t say, or hasn’t shown, which skin tones its claim covers.'], [of(plain), 'chose Dewleaf when we added a different true fact. So it isn’t just about adding words.']]
    : [[of(w.sawNewWords), 'who stayed with the other brand mentioned Dewleaf’s new words, and still chose “fragrance-free”.'], [of(w.sensitive), 'who stayed also liked “for sensitive skin”. Dewleaf has no proof for that, so it can’t say it.']];
  return (<section className="xray whyx"><header><h2>{helped ? 'Why did one sentence change the choice?' : 'Why wasn’t this sentence enough?'}</h2>
      <p className="big">{helped ? `Because it answers ${['no', 'one', 'two', 'three'][w.answered]} things the shopper asked about, with a test on people like her. The other brand promises no white cast, but doesn’t say for which skin tones.` : 'It answers one thing the shopper asked about, and the other brand already says it more firmly.'}</p>
      <p className="line">“<Marks text={all.added_text} parts={w.rows.filter(r => r.changed).map(r => r.now[1])} />”</p></header>
    <div className="xr head" aria-hidden="true"><span>The shopper asked for</span><span>Another brand</span><span>Dewleaf before</span><span>Dewleaf with the fix</span></div>
    {w.rows.map(r => <div className="xr" key={r.asked}><p>“{r.asked}”</p><Cell who="Another brand" status={r.rival[0]} quote={r.rival[1]} /><Cell who="Dewleaf before" status={r.before[0]} quote={r.before[1]} />
      <div className={`cell now ${r.now[0]}`}><span className="who">Dewleaf with the fix</span><b>{r.changed ? SAY[r.now[0]] : 'No change'}</b><q>{r.now[1]}</q>{r.said && <small>{of(r.said)} AI shoppers mentioned this in their reason</small>}</div></div>)}
    <ul className="facts">{facts.map(([a, b]) => <li key={b}><b>{a}</b>{b}</li>)}</ul>
    <p className="how">The AI gives reasons, not a score. We matched the fix to the need, and code counted the reasons by keyword.</p></section>);
}
export function Rematch({ n, live, fix, result, setResult, next, back }) {
  const [r, setR] = useState(result?.runs || { before: [], after: [], guardBefore: [], guardAfter: [] });
  const [again, setAgain] = useState(0), [pick, setPick] = useState(null), skip = useRef(Boolean(result));
  useEffect(() => {
    if (skip.current) { skip.current = false; return undefined; }
    let on = true; const acc = { before: [], after: [], guardBefore: [], guardAfter: [] };
    const put = (k, v) => { if (!on) return; acc[k] = [...acc[k], v]; setR({ ...acc }); };
    setR({ ...acc }); setResult(null); setPick(null);
    const saved = !live && savedRematch(n.id, fix.added_text);
    (async () => {
      if (live) {
        const jobs = [...Array(10)].flatMap((_, i) => [['before', n.id, '', i], ['after', n.id, fix.added_text, i]]).concat([...Array(10)].flatMap((_, i) => [['guardBefore', 'N6', '', i], ['guardAfter', 'N6', fix.added_text, i]]));
        await pool(jobs.map(([k, id, t, i]) => async () => { if (on) put(k, await liveShopper(id, t, n.rival, i % 2 === 0)); }), 5);
      } else {
        const wait = ms => new Promise(f => setTimeout(f, ms));
        await wait(900);
        for (let i = 0; i < 10 && on; i++) { put('before', saved.before[i]); await wait(240); put('after', saved.after[i]); await wait(260); }
        for (let i = 0; i < saved.guardBefore.length && on; i++) { put('guardBefore', saved.guardBefore[i]); put('guardAfter', saved.guardAfter[i]); await wait(90); }
        await wait(700);
      }
      if (!on) return;
      const count = Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, wins(v)]));
      const all = !live && fix.added_text === n.fix.added_text ? evals.needs[n.id] : null, here = countBatch(acc, n.rival); // `all` adds up every saved batch of these words
      setResult({ runs: acc, count, all, here, strength: all?.strength || strengthOf(here), verdict: all ? all.verdict : verdict(here), live, model: live || run.model });
    })();
    return () => { on = false; };
  }, [again]);
  const c = k => wins(r[k]), v = result?.verdict, last = r.after.at(-1);
  return (<div className="wrap page rematch">
    <h1>{result ? 'Did the fact change the choice?' : 'New shoppers are choosing'}</h1>
    <Why>Same need, same products, one change. So if the choice moves, we know what moved it.</Why>
    <Did ai="plays 40 new shoppers, each in a fresh chat" code="balances the list order, checks budgets and counts" />
    <p className="lede">Dewleaf is listed above its main rival for half the shoppers and below it for the other half. Everything else is shuffled.</p>
    <div className="stage two"><Shelf title="Before" runs={r.before} count={c('before')} onPick={i => setPick({ k: 'before', i })} /><Shelf title="With the fix" runs={r.after} count={c('after')} onPick={i => setPick({ k: 'after', i })} /></div>
    <p className="hint">Click any shopper to see their decision.</p>
    {pick && <ShopperPanel n={n} runs={r[pick.k]} i={pick.i} after={pick.k === 'after'} model={live || run.model} go={i => setPick({ ...pick, i })} close={() => setPick(null)} />}
    <div className="under">
      <section className="guard"><h2>Everyday shoppers</h2><p>A check that the fix doesn’t put off people who just want a simple sunscreen.</p>
        <div><span>Before</span><Pips won={c('guardBefore')} label={`Before: Dewleaf chosen ${c('guardBefore')} of 10 times`} /><b>{r.guardBefore.length ? `${c('guardBefore')} of 10` : 'Waiting'}</b></div><div><span>With the fix</span><Pips won={c('guardAfter')} label={`With the fix: Dewleaf chosen ${c('guardAfter')} of 10 times`} /><b>{r.guardAfter.length ? `${c('guardAfter')} of 10` : 'Waiting'}</b></div></section>
      <section className={`result ${v || 'wait'}`} aria-live="polite">
        {!result ? <><h2>What the last shopper said</h2><p>{last ? mask(last.reason) || last.invalid : 'Waiting for the first choice.'}</p></>
          : <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <h2>{VERDICTS[v]}</h2>
            <p>{result.all && v !== 'helped' ? <>One early run gave {Math.max(...result.all.first.batches)} of 10 and looked like a win. With list order balanced, {of(total(result.all.counts.after))} shoppers chose Dewleaf. {v === 'position' ? EXPLAIN.position : 'That is not enough to act on.'}</>
              : <>{EXPLAIN[v]}{result.all && ` This batch gave ${result.count.after} of 10. All ${result.all.batches.length} batches together gave ${of(total(result.all.counts.after))}.`}</>}</p>
            {result.all && v !== 'helped' && <Rounds all={result.all} />}
          </motion.div>}
      </section>
    </div>
    {result?.all && <WhyItChanged n={n} all={result.all} />}
    {result && <section className="strongbox"><Strength list={result.strength} /></section>}
    <p className="warn">Test shoppers are AI. This is not a sales forecast.</p>
    <Actions><Button size="large" isDisabled={!result} onClick={next}>Make the decision</Button><Button size="large" variant="secondary" isDisabled={!result} onClick={() => setAgain(a => a + 1)}>{live ? 'Run it again' : 'Replay'}</Button><Back onClick={back} /></Actions>
  </div>);
}

function Size() {
  const [searches, setS] = useState(''), [extra, setE] = useState(''), a = Number(searches), b = Number(extra), ok = a > 0 && b > 0;
  return (<section className="size"><div><h2>What would this be worth to you?</h2><p>Use your own numbers. ClearPick doesn’t guess sales.</p></div>
    <TextInput label="Relevant searches a month" type="number" placeholder="From your dashboard" value={searches} onChange={({ value }) => setS(value)} />
    <TextInput label="Extra orders per 1,000 searches" type="number" placeholder="Your target" value={extra} onChange={({ value }) => setE(value)} />
    <p className="sum" aria-live="polite">{ok ? <><b>₹{Math.round(a / 1000 * b * P1.price).toLocaleString('en-IN')}</b> a month in extra orders at ₹{P1.price} each, if you hit that target</> : <>Every extra order is worth <b>₹{P1.price}</b></>}</p></section>);
}

export function Decide({ n, fix, result, entries, memory, act, state, setState, edit, home }) {
  const [reason, setReason] = useState(''), past = memory[n.label], track = trackRecord(memory), missed = track.of > track.right && state !== 'outcome', src = doc(fix.source_id);
  const good = result?.verdict === 'helped' && (!missed || Boolean(result.strength?.every(s => s.status === 'pass'))); // after a wrong call, a fix needs all four checks before Publish is suggested
  const go = (decision, why = reason.trim()) => { act(decision, why); setReason(''); };
  const deciding = !state || state === 'why', outcome = state === 'outcome' ? past : null, up = state === 'published' || (outcome && !outcome.down);
  return (<div className="wrap page">
    <h1>{outcome ? (up ? 'Example: orders say keep it' : outcome.state === 'returns' ? 'Example: returns say take it down' : 'Example: orders say take it down') : state === 'published' ? 'Live in the sample store' : state === 'rejected' ? 'Fix rejected. Nothing changed.' : state === 'why' ? 'Why are you rejecting it?' : 'Your decision'}</h1>
    <Why>The merchant decides. In a real pilot, paid orders decide what stays.</Why>
    <Did ai="nothing. It can’t publish" code="keeps the record and applies what was learned" you="publish, edit, reject or undo" />
    <div className="decide">
      <section className={`store${up ? ' live' : ''}`}>
        <div className="bar"><i /><i /><i /><span>Dewleaf sample store</span></div>
        <div className="in"><img src="packs/P1.webp" alt="Dewleaf sunscreen tube" width="480" height="955" /><div><h2>{P1.title}</h2><p className="price">₹{P1.price}<span>{P1.size}</span></p><p>{P1.description}{up ? <motion.mark className="add" initial={{ opacity: 0 }} animate={{ opacity: 1 }}> {fix.added_text}</motion.mark> : ''}</p>
          <p className="state">{up ? 'New words are live' : outcome ? 'Original listing is back' : 'Original listing is live'}</p></div></div>
      </section>
      <section className="receipt"><h2>{state === 'published' || outcome ? 'What you published' : state === 'rejected' ? 'What you rejected' : 'What you’re deciding on'}</h2><dl>
        <dt>Need</dt><dd>{n.label}</dd><dt>Words</dt><dd>{fix.added_text}</dd><dt>Source</dt><dd>{src.name}</dd>
        <dt>Test</dt><dd>{result ? <>{result.all ? <b>{of(total(result.all.counts.before))} → {of(total(result.all.counts.after))}</b> : <b>{result.count.before} → {result.count.after} of 10</b>}<br />{VERDICTS[result.verdict]}</> : 'Not tested'}</dd></dl>
        {!state && missed && <p className="care">The AI shoppers got an earlier fix wrong, so ClearPick now suggests publishing only if all four checks pass.</p>}
        {!state && <><TextInput label="Reason (optional)" placeholder="Why did you decide this?" value={reason} onChange={({ value }) => setReason(value)} maxCharacters={200} />
          <div className="btns"><Button isFullWidth size="large" isDisabled={!result} variant={good ? 'primary' : 'secondary'} onClick={() => go('Published')}>Publish to sample store</Button><Button isFullWidth size="large" variant={good ? 'secondary' : 'primary'} onClick={edit}>Edit again</Button><Button isFullWidth size="large" variant="tertiary" onClick={() => setState('why')}>Reject</Button></div></>}
        {state === 'why' && <div className="btns"><p>Pick a reason. It changes what ClearPick does next.</p>{Object.entries(REASONS).map(([k, r]) => <Button key={k} isFullWidth size="large" variant="secondary" onClick={() => go('Rejected', reason.trim() ? `${r}: ${reason.trim()}` : r)}>{r}</Button>)}<Button isFullWidth variant="tertiary" onClick={() => setState(null)}>Don’t reject</Button></div>}
        {state === 'rejected' && past?.lesson && <p className="care"><b>ClearPick learned</b>{past.lesson}</p>}
        {(state === 'published' || outcome) && <div className="btns"><Button isFullWidth size="large" onClick={home}>Next missed need</Button><Button isFullWidth size="large" variant="secondary" onClick={() => go('Undone')}>Undo</Button></div>}
        {state === 'rejected' && <div className="btns"><Button isFullWidth size="large" onClick={home}>Next missed need</Button><Button isFullWidth size="large" variant="secondary" onClick={edit}>Edit again</Button></div>}
      </section>
    </div>
    {(state === 'published' || outcome) && <section className="after tryit"><h2>Then the orders come in. What does ClearPick do?</h2><p>Pick an example. These are not real results. In a pilot, paid orders and returns would decide.</p>
      <div className="outs" role="group" aria-label="Example outcomes">{Object.entries(OUTCOMES).map(([k, o]) => <button key={k} type="button" aria-pressed={outcome?.state === k} onClick={() => go('Outcome', o)}>{o}</button>)}</div>
      <div aria-live="polite">{outcome && <ul className="does">
        <li><b>The listing</b>{up ? 'The new words stay.' : 'The new words come off. The original is back.'}</li>
        <li><b>The AI shoppers</b>{outcome.right ? 'They called it right.' : 'They got this wrong.'}</li>
        <li><b>Next time</b>{{ up: 'This need is done. ClearPick moves on to the next one.', flat: 'This need moves down. ClearPick asks for stronger tests before it suggests publishing again.', returns: 'ClearPick warns you if these words come back, and asks for stronger tests before it suggests publishing.' }[outcome.state]}</li></ul>}</div></section>}
    {deciding && <section className="after"><h2>What happens next</h2><p>In a real version, paid orders decide if this worked, not AI shoppers.</p>
      <ol><li><b>Publish on one product</b>Similar products stay unchanged as the comparison.</li><li><b>Compare paid orders</b>Orders per 1,000 relevant searches, changed against unchanged.</li><li><b>Watch returns</b>If more people send it back, the line comes down.</li><li><b>Learn</b>Your reasons and the orders change what ClearPick suggests next.</li></ol></section>}
    <Size />
    {entries.length > 0 && <section className="log"><h2>Decision record</h2><ul>{[...entries].reverse().map((e, i) => <li key={i}><Badge color={{ Published: 'positive', Rejected: 'negative', Undone: 'notice', Outcome: 'information' }[e.decision]}>{e.decision === 'Outcome' ? 'Example' : e.decision}</Badge><div><b>{e.words}</b><span>{e.need} · Source: {e.source} · Test: {e.test}</span><span>{e.decision === 'Outcome' ? 'Example outcome' : 'Reason'}: {e.reason || 'none given'}</span></div><time>{new Date(e.time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</time></li>)}</ul></section>}
  </div>);
}
