import React, { useRef, useState } from 'react';
import { Badge, Button } from '@razorpay/blade/components';
import { GATES, healthTerm, codeCheck, stoppedBy } from '../../shared/engine.js';
import { evals, need, sample, doc } from './data.js';
import { Check, Why } from './ui.jsx';

const TABS = ['Evals', 'Guardrails', 'Analytics'], of = c => `${c.won} of ${c.of}`;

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
  const keys = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const t = (tab + d + 3) % 3; setTab(t); refs.current[t].focus(); };
  return (<div className="wrap page how">
    <h1>How we know</h1>
    <Why>We don’t simulate people. We test the AI that recommends products.</Why>
    <div className="tabs" role="tablist" aria-label="How we know" onKeyDown={keys}>{TABS.map((t, i) => <button key={t} type="button" role="tab" id={`tab${i}`} aria-controls="tabpanel" aria-selected={i === tab} tabIndex={i === tab ? 0 : -1} ref={e => { refs.current[i] = e; }} onClick={() => setTab(i)}>{t}</button>)}</div>
    <div role="tabpanel" id="tabpanel" aria-labelledby={`tab${tab}`} className="panelbody">{tab === 0 ? <Evals /> : tab === 1 ? <Guardrails /> : <Analytics entries={entries} />}</div>
    <p className="warn">Test shoppers are AI. None of this is a sales forecast.</p>
    <div className="actions"><Button size="large" onClick={back}>Back to the steps</Button></div>
  </div>);
}
