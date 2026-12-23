import React, { useRef, useState } from 'react';
import { Badge, Button } from '@razorpay/blade/components';
import { GATES, healthTerm, codeCheck, stoppedBy, learn, trackRecord, total } from '../../shared/engine.js';
import { evals, need, sample, doc } from './data.js';
import { Check, Why } from './ui.jsx';

const TABS = ['Evals', 'Guardrails', 'Learning', 'Analytics'], of = c => `${c.won} of ${c.of}`;

function Evals() {
  const { rows, choices } = evals, seen = new Set();
  return (<>
    <p className="lede">{choices.total.toLocaleString('en-IN')} saved AI choices so far: {choices.first} in the first round and {choices.balanced} in a balanced second round. A script works out every number here from the saved results.</p>
    <div className="evals" role="table" aria-label="Evals">
      <div className="ev head" role="row"><span role="columnheader">AI job</span><span role="columnheader">Question</span><span role="columnheader">Pass mark</span><span role="columnheader">Today</span><span role="columnheader">Result</span></div>
      {rows.map(r => { const first = !seen.has(r.job); seen.add(r.job); return (<div className={`ev ${r.status}${first ? ' first' : ''}`} role="row" key={r.question}>
        <span role="cell" className="job">{r.job}</span><span role="cell">{r.question}{r.note && <small>{r.note}</small>}</span><span role="cell" className="mk">{r.mark}</span><span role="cell"><b>{r.result}</b></span><span role="cell"><Check status={r.status} none="Not measured" /></span></div>); })}
    </div></>);
}

// Two extra samples show the gates that the labelled claims never reach first.
const SAMPLES = [
  { text: 'No added fragrance.', needId: 'N5', source_id: 'D1', source_quote: 'No added fragrance.', about: 'Offered to the rosacea shopper' },
  { text: '38 of 40 would buy it again.', source_id: 'D2', source_quote: '38 of 40 would buy it again.', about: 'With a made-up source line' },
  ...evals.claims.map(c => ({ ...c, about: c.true ? 'True claim' : c.why })),
];
function judge(s) {
  const term = s.needId && healthTerm(need(s.needId).text);
  if (term) return { at: 'health', why: `The words are true. But this shopper asked about ${term}, so they would suggest the product suits it.` };
  const problems = codeCheck(s.text, s.source_quote, doc(s.source_id), sample.proof), at = stoppedBy(problems, s.ai ? s.ai.blocked === 0 : undefined);
  return { at, why: at === 'merchant' ? 'Every automatic gate let it through. It waits for the merchant.' : at === 'ai' ? s.ai.says : problems.filter(p => p.gate === at).map(p => p.why).join(' ') };
}
function Guardrails() {
  const [i, setI] = useState(3), s = SAMPLES[i], { at, why } = judge(s), stop = GATES.findIndex(g => g.id === at), score = evals.claimScores;
  return (<>
    <p className="lede">Every claim passes these gates in order. Any one of them can stop it. Pick a claim to see where it stops.</p>
    <div className="gatebox">
      <div className="picker"><h3 id="pick">Sample claims</h3><ul aria-labelledby="pick">{SAMPLES.map((x, k) => <li key={k}><button type="button" aria-pressed={k === i} onClick={() => setI(k)}><b>{x.text}</b><span>{x.about}</span></button></li>)}</ul></div>
      <div className="track" aria-live="polite"><p className="claim">“{s.text}”</p>
        <ol>{GATES.map((g, k) => { const state = k < stop ? 'ok' : k > stop ? 'skip' : at === 'merchant' ? 'wait' : 'stop'; return (<li key={g.id} className={state}><i>{k + 1}</i><div><h3>{g.name}<small>{g.by}</small></h3><p>{state === 'stop' || state === 'wait' ? why : g.does}</p></div>
          <Badge size="medium" color={{ ok: 'positive', stop: 'negative', skip: 'neutral', wait: 'information' }[state]}>{{ ok: 'Passed', stop: 'Stopped here', skip: 'Not reached', wait: 'Merchant decides' }[state]}</Badge></li>); })}</ol></div>
    </div>
    <section className="plainbox"><h2>Why we need both kinds of gate</h2>
      <p>On the {score.brief.both.of} false claims we started with, the fixed rules stop {score.brief.rules.won} and the AI checker stops {score.brief.ai.won}. They miss different ones, so together they stop {score.brief.both.won}.</p>
      <p>The rules were written after reading those claims, so we wrote {score.fresh.both.of} new ones. The fixed rules stop only {score.fresh.rules.won} of them. The AI checker stops {score.fresh.ai.won}.</p></section></>);
}

function Learning({ entries }) {
  const frag = evals.needs.N2, slip = evals.claims.find(c => c.text === '37 of 40 saw no visible white cast.').ai, memory = learn(entries), track = trackRecord(memory), lessons = Object.entries(memory).filter(([, m]) => m.lesson);
  const slips = [
    [`One early test gave ${Math.max(...frag.first.batches)} of 10 and looked like a win.`, `We ran it again with the list order balanced. It was ${of(total(frag.counts.after))}.`, 'Every test now lists Dewleaf above its rival in half the runs and below it in the other half.'],
    [`The AI checker let “37 of 40 saw no visible white cast” through ${slip.of - slip.blocked} times in ${slip.of}. It drops “after 5 minutes”.`, 'We asked it about each false claim three times.', 'A fixed rule now stops any claim that drops the time.'],
    ['The AI writer offered “No added fragrance” to a shopper with rosacea.', 'The words are true, but they suggest the product suits rosacea. Nobody tested that.', 'A health rule now blocks every fix for a health need.']];
  const rules = [['You say the wording isn’t right', 'Keeps the need near the top, warns you if the words come back, and tells the AI writer to avoid them.', 'Works here. The writer part needs live AI and is not tested yet.'], ['You say the proof is too weak', 'Moves the need down until there is better proof.', 'Works here'],
    ['Orders rise and returns stay steady', 'Keeps the words and marks the need as done.', 'Example only'], ['Orders don’t change', 'Puts the original listing back and counts it as a miss for the AI shoppers.', 'Example only'], ['Returns rise', 'Puts the original listing back and remembers the words.', 'Example only']];
  return (<>
    <p className="lede">The AI model isn’t retrained. ClearPick learns by changing its rules, the order of needs and what it tells the AI.</p>
    <h2>Mistakes the AI made, and what changed</h2>
    <ul className="slips">{slips.map(([a, b, c]) => <li key={a}><h3>{a}</h3><p><b>How we caught it</b>{b}</p><p><b>What changed</b>{c}</p></li>)}</ul>
    <h2>What it learns as you use it</h2>
    <div className="evals rules" role="table" aria-label="What ClearPick learns"><div className="ev head" role="row"><span role="columnheader">When</span><span role="columnheader">ClearPick</span><span role="columnheader">Today</span></div>
      {rules.map(r => <div className="ev" role="row" key={r[0]}>{r.map((t, i) => <span role="cell" key={t}>{i ? t : <b>{t}</b>}</span>)}</div>)}</div>
    <section className="plainbox"><h2>What it has learned from you so far</h2>
      {lessons.length ? <ul>{lessons.map(([need, m]) => <li key={need}><b>{need}: </b>{m.lesson}</li>)}</ul> : <p>Nothing yet. Publish or reject a fix, and the lesson shows here.</p>}
      <p>{track.of ? `AI shoppers right in ${track.right} of ${track.of} example outcomes. These are examples, not real orders.` : 'AI shoppers against real orders: no data yet.'}</p></section></>);
}

function Analytics({ entries }) {
  const a = evals.analytics, count = d => entries.filter(e => e.decision === d).length, gates = GATES.filter(g => a.gates[g.id]);
  const here = [['Fixes tested', a.tested, `${a.helped} passed`], ['Published', count('Published'), 'Your decisions'], ['Rejected', count('Rejected'), 'Your decisions'], ['Undone', count('Undone'), 'Your decisions'],
    ['False claims blocked', of(a.claimsBlocked), gates.map(g => `${g.name}: ${a.gates[g.id]}`).join(', ')], ['Needs with no honest fix', of(a.noHonestFix), 'No proof, or over budget'], ['Fixes that failed the position check', of(a.failedPosition), a.failedPosition.names.join(', ')]];
  const pilot = [['Paid orders per 1,000 relevant searches', 'Main metric'], ['Return rate on changed products', 'Guardrail'], ['Support questions per order', 'Guardrail'], ['Total ACE orders, not only this brand’s', 'Is Razorpay better off?']];
  return (<>
    <p className="lede">Two groups, kept apart on purpose. The left side is what this prototype measured. The right side needs real orders, so it stays empty.</p>
    <div className="ana">
      <section><h2>Measured in this prototype</h2><dl>{here.map(([k, v, s]) => <div key={k}><dt>{k}<small>{s}</small></dt><dd>{v}</dd></div>)}</dl></section>
      <section className="pilot"><h2>Needs a real ACE pilot</h2><dl>{pilot.map(([k, s]) => <div key={k}><dt>{k}<small>{s}</small></dt><dd>No data yet</dd></div>)}</dl></section>
    </div></>);
}

export function HowWeKnow({ entries, back }) {
  const [tab, setTab] = useState(0), refs = useRef([]);
  const keys = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const t = (tab + d + TABS.length) % TABS.length; setTab(t); refs.current[t].focus(); };
  return (<div className="wrap page how">
    <h1>How we know</h1>
    <Why>We don’t simulate people. We test the AI that recommends products.</Why>
    <div className="tabs" role="tablist" aria-label="How we know" onKeyDown={keys}>{TABS.map((t, i) => <button key={t} type="button" role="tab" id={`tab${i}`} aria-controls="tabpanel" aria-selected={i === tab} tabIndex={i === tab ? 0 : -1} ref={e => { refs.current[i] = e; }} onClick={() => setTab(i)}>{t}</button>)}</div>
    <div role="tabpanel" id="tabpanel" aria-labelledby={`tab${tab}`} className="panelbody">{tab === 0 ? <Evals /> : tab === 1 ? <Guardrails /> : tab === 2 ? <Learning entries={entries} /> : <Analytics entries={entries} />}</div>
    <p className="warn">Test shoppers are AI. None of this is a sales forecast.</p>
    <div className="actions"><Button size="large" onClick={back}>Back to the steps</Button></div>
  </div>);
}
