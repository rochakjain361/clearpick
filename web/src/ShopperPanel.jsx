import React, { useEffect, useRef } from 'react';
import { Button } from '@razorpay/blade/components';
import { product, mask } from './data.js';

const name = id => (id === 'P1' ? 'Dewleaf' : 'Another brand');

/** One saved choice, laid out in full. It reads the record; it does not ask the AI anything new. */
export function ShopperPanel({ n, runs, i, after, model, go, close }) {
  const r = runs[i], box = useRef(null), back = useRef(document.activeElement);
  const picked = product(r.choice), missing = r.missing_facts.filter(m => m.product_id === 'P1').map(m => m.fact), other = r.missing_facts.filter(m => m.product_id !== 'P1').map(m => m.fact);
  useEffect(() => {
    const from = back.current, old = document.body.style.overflow; document.body.style.overflow = 'hidden'; box.current.focus();
    return () => { document.body.style.overflow = old; from?.focus?.(); };
  }, []);
  const keys = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const all = [...box.current.querySelectorAll('button:not(:disabled)')], first = all[0], last = all.at(-1); // keep focus inside the panel
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return (<div className="veil" onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <aside className="side" role="dialog" aria-modal="true" aria-labelledby="side-title" tabIndex={-1} ref={box} onKeyDown={keys}>
      <header><div><span>{after ? 'With the fix' : 'Before'} · Shopper {i + 1} of 10</span><h2 id="side-title">This shopper’s decision</h2></div>
        <button type="button" className="x" aria-label="Close" onClick={close}>×</button></header>
      <dl>
        <dt>What they asked for</dt><dd>“{n.text}”</dd>
        <dt>The order they saw</dt><dd><ol className="saw">{r.order.map(id => <li key={id} className={id === r.choice ? 'on' : ''}><span>{name(id)}</span><span>₹{product(id).price}</span><em>{[id === n.rival && 'Main rival', id === r.choice && 'Chosen'].filter(Boolean).join(' · ')}</em></li>)}</ol></dd>
        <dt>What they chose</dt><dd><b>{r.invalid ? 'No valid choice' : picked ? `${name(r.choice)}, ₹${picked.price}` : 'Nothing'}</b></dd>
        <dt>Their reason</dt><dd>{r.invalid || mask(r.reason) || 'None given'}</dd>
        <dt>The line that decided it</dt><dd>{r.deciding_fact ? <q>{mask(r.deciding_fact)}</q> : 'None given'}</dd>
        <dt>What Dewleaf’s listing was missing</dt><dd>{missing.length ? mask(missing.join('. ')) : 'Nothing named'}{other.length > 0 && <small>For other brands: {mask(other.join('. '))}</small>}</dd>
        <dt>AI model</dt><dd>{r.model || model}</dd>
      </dl>
      <footer><Button size="small" variant="secondary" isDisabled={i === 0} onClick={() => go(i - 1)}>Previous</Button><Button size="small" variant="secondary" isDisabled={i >= runs.length - 1} onClick={() => go(i + 1)}>Next shopper</Button></footer>
    </aside></div>);
}
