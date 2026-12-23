import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BladeProvider, Badge, Switch } from '@razorpay/blade/components';
import { bladeTheme } from '@razorpay/blade/tokens';
import '@razorpay/blade/fonts.css';
import './app.css';
import { VERDICTS, TESTABLE, total, learn } from '../../shared/engine.js';
import { needs, run, doc, health, log, day } from './data.js';
import { HowWeKnow } from './HowWeKnow.jsx';
import { CASES, MissedNeeds, LossReplay, NoFix, OneFactFix, Rematch, Decide } from './screens.jsx';

const STEPS = ['Start', 'Why', 'Fix', 'Test', 'Decide'];
const PATHS = ['', 'why', 'fix', 'test', 'decide'];
const fresh = n => ({ ...n.fix, checkedText: n.fix.added_text, check: run.checks.find(c => c.added_text === n.fix.added_text && c.source_id === n.fix.source_id) });

function App() {
  const [step, setStep] = useState(0), [reached, setReached] = useState(0), [id, setId] = useState(null), [fix, setFixRaw] = useState(null), [result, setResult] = useState(null);
  const [state, setState] = useState(null), [entries, setEntries] = useState([]), [server, setServer] = useState(null), [saved, setSaved] = useState(true), [how, setHow] = useState(false), idRef = useRef(null);
  const n = needs.find(x => x.id === id), live = !saved && server?.model, memory = learn(entries);
  useEffect(() => { health().then(async h => { setServer(h); setEntries(await log.read(Boolean(h))); }); }, []);
  // Each step has its own address, like #test-N1. Refresh and the browser's Back button read it.
  const visit = (s, x) => { const to = s && x ? `#${PATHS[s]}-${x}` : location.pathname + location.search; if (location.hash !== (s && x ? to : '')) history.pushState(null, '', to); setHow(false); };
  const load = x => { const m = needs.find(y => y.id === x); idRef.current = x; setId(x); setFixRaw(TESTABLE.includes(m.status) ? fresh(m) : null); setResult(null); setState(null); };
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1), [path, x] = h.split('-'), m = needs.find(y => y.id === x), s = PATHS.indexOf(path);
      window.scrollTo(0, 0);
      if (h === 'how-we-know') { setHow(true); return; }
      setHow(false);
      if (!m || s < 1) { setStep(0); return; }
      let to = TESTABLE.includes(m.status) ? s : 1;
      if (idRef.current !== x) { load(x); to = Math.min(to, 3); setReached(to); } // a refreshed decision needs its test again
      if (to !== s) history.replaceState(null, '', `#${PATHS[to]}-${x}`);
      setStep(to);
    };
    read(); window.addEventListener('popstate', read); return () => window.removeEventListener('popstate', read);
  }, []);
  const leave = () => visit(step, id);
  const go = s => { visit(s, id); setStep(s); setReached(r => Math.max(r, s)); window.scrollTo(0, 0); };
  const open = (x, s = 1) => { load(x); visit(s, x); setReached(s); setStep(s); window.scrollTo(0, 0); };
  const setFix = f => { if (f.added_text !== fix.added_text) { setResult(null); setReached(2); setState(null); } setFixRaw(f); };
  const act = async (decision, reason) => {
    setState({ Published: 'published', Rejected: 'rejected', Undone: null, Outcome: 'outcome' }[decision]);
    const entry = { decision, reason, need: n.label, words: fix.added_text, source: doc(fix.source_id).name, test: result ? `${result.all ? `${total(result.all.counts.before).won} → ${total(result.all.counts.after).won} of ${total(result.all.counts.after).of}` : `${result.count.before} → ${result.count.after} of 10`}, ${VERDICTS[result.verdict].toLowerCase()} (${result.live ? 'live run' : 'recorded run'})` : 'not tested' };
    try { setEntries(await log.add(Boolean(server), entry)); } catch { setEntries(e => [...e, { ...entry, time: new Date().toISOString() }]); }
  };
  const startOver = async () => { try { await log.clear(Boolean(server)); } catch { /* the screen still resets */ } setEntries([]); idRef.current = null; setId(null); setFixRaw(null); setResult(null); setState(null); setReached(0); home(); };
  const home = () => { visit(0); setStep(0); window.scrollTo(0, 0); };
  const nofix = n && !TESTABLE.includes(n.status);
  return (<>
    <header className="top"><div className="wrap">
      <button type="button" className="logo" onClick={home} aria-label="ClearPick, go to the start"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="#1566f1" /><circle cx="9" cy="16" r="3" fill="#fff" opacity=".45" /><circle cx="23" cy="16" r="3" fill="#fff" opacity=".45" /><circle cx="16" cy="16" r="4.6" fill="#d9f27e" /></svg>ClearPick</button>
      <nav aria-label="Steps"><ol>{STEPS.map((s, i) => { const off = i > reached || (nofix && i > 1); return <li key={s}><button type="button" disabled={off} aria-current={!how && i === step ? 'step' : undefined} onClick={() => go(i)}><i>{i + 1}</i><span>{s}</span></button></li>; })}</ol></nav>
      <a className="howlink" href="#how-we-know" aria-current={how ? 'page' : undefined}>How we know</a>
      <div className="flags">
        {server?.model && <label className="sw">Use saved run <Switch accessibilityLabel="Use saved run" size="small" isChecked={saved} onChange={({ isChecked }) => { setSaved(isChecked); setResult(null); }} /></label>}
        <span className="rec" title={live || run.model}><i className={live ? 'on' : ''} />Sample data, {live ? 'live AI run' : 'recorded AI run'}</span></div>
    </div></header>
    {!how && step > 0 && <div className="cases"><div className="wrap" role="group" aria-label="Choose a story">{CASES.map(c => <button key={c.id} type="button" className={c.good ? 'good' : 'bad'} aria-pressed={c.id === id} onClick={() => c.id !== id && open(c.id, Math.min(step, 3))}>{c.name}</button>)}</div></div>}
    {how ? <main key="how"><HowWeKnow entries={entries} back={leave} /></main> : <main key={`${step}${id}`}>
      {step === 0 && <MissedNeeds open={open} entries={entries} startOver={startOver} />}
      {step === 1 && (nofix ? <NoFix n={n} back={home} /> : <LossReplay n={n} next={() => go(2)} back={home} />)}
      {step === 2 && <OneFactFix n={n} live={live} past={memory[n.label]} fix={fix} setFix={setFix} next={() => go(3)} back={() => go(1)} />}
      {step === 3 && <Rematch n={n} live={live} fix={fix} result={result} setResult={r => { setResult(r); setState(null); }} next={() => go(4)} back={() => go(2)} />}
      {step === 4 && <Decide n={n} fix={fix} result={result} entries={entries} memory={memory} act={act} state={state} setState={setState} edit={() => { setState(null); go(2); }} home={home} other={id === CASES[0].id ? () => open(CASES[1].id) : null} />}
    </main>}
    <footer className="foot"><div className="wrap">Prototype for a product assignment. Dewleaf and every brand here are fictional. Built with Blade, Razorpay’s open source design system. Not a Razorpay product.</div></footer>
  </>);
}
createRoot(document.getElementById('root')).render(<BladeProvider themeTokens={bladeTheme} colorScheme="light"><App /></BladeProvider>);
