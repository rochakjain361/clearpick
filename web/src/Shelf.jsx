import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import NumberFlow from '@number-flow/react';
import { wins } from '../../shared/engine.js';
import spots from '../../data/spots.json';
import { sample, topChoice } from './data.js';

const LIT = ['P1', 'P2', 'P4']; // products with a rendered spotlight view

/** One shopper. Waits at the front of the store, then walks to the product they chose. */
function Person({ i, spot, moved, still, out, label, onOpen }) {
  const at = { left: `${Math.min(97, Math.max(3.5, spot.x))}%`, top: `${spot.y}%`, height: `${spot.h * 1.14}%` };
  const As = onOpen ? motion.button : motion.span, extra = onOpen ? { type: 'button', 'aria-label': label, 'aria-haspopup': 'dialog', onClick: onOpen } : {};
  return (
    <As {...extra} className={`person${out ? ' out' : ''}${onOpen ? ' can' : ''}`} initial={still ? at : false} animate={at} transition={still ? { duration: 0 } : { duration: 1.05, ease: [0.45, 0, 0.3, 1] }} style={{ zIndex: Math.round(spot.y * 10) }}>
      <motion.img src={`store/s${i % 10}.webp`} alt="" width="260" height="420" animate={moved && !still ? { y: ['0%', '-7%', '0%', '-7%', '0%', '-7%', '0%'], rotate: [0, -3, 0, 3, 0, -3, 0] } : { y: '0%', rotate: 0 }} transition={{ duration: 1.05 }} />
    </As>);
}

/** The store is the chart: the crowd at each niche is the number of shoppers who chose that product. */
export function Store({ view = 'panel', runs, total = 10, still, onPick }) {
  const place = spots[view], seen = {}, reduce = useReducedMotion() || still, lead = runs.length ? topChoice(runs.map(r => ({ choice: r.invalid ? 'none' : r.choice }))) : null;
  return (
    <div className={`store3d ${view}`} role={onPick ? 'group' : 'img'} aria-label={sample.products.map(p => `${p.id === 'P1' ? 'Dewleaf' : `Another brand at ₹${p.price}`}: ${wins(runs, p.id)}`).join(', ') + ` of ${runs.length} shoppers`}>
      {view === 'panel' && <img src="store/panel-off.webp" alt="" className="bg" />}
      {LIT.map(id => ((view === 'panel' || id !== 'P1') ? <img key={id} src={`store/${view}-${id}.webp`} alt="" className={`bg lit${lead === id ? ' on' : ''}`} /> : null))}
      {sample.products.map(p => <p key={p.id} className={`plate${p.id === 'P1' ? ' ours' : ''}`} style={{ left: `${place.labels[p.id].x}%`, top: `${place.labels[p.id].y}%` }}>{p.id === 'P1' ? 'Dewleaf' : 'Another brand'}<span>₹{p.price}</span></p>)}
      {Array.from({ length: total }, (_, i) => {
        const r = runs[i], out = r && (r.invalid || !place.niches[r.choice]), go = r && !out, k = go ? (seen[r.choice] = (seen[r.choice] ?? -1) + 1) : 0;
        return <Person key={i} i={i} onOpen={r && onPick ? () => onPick(i) : undefined} label={r && `Shopper ${i + 1}. Chose ${go ? (r.choice === 'P1' ? 'Dewleaf' : 'another brand') : 'nothing'}. See this shopper’s decision`} moved={go} still={reduce} out={out} spot={go ? place.niches[r.choice][k] : place.wait[i]} />;
      })}
    </div>);
}

/** Plays saved choices once when the page opens. */
export function Opening({ runs }) {
  const [n, setN] = useState(0), reduce = useReducedMotion();
  useEffect(() => { if (reduce) { setN(runs.length); return undefined; } const t = setInterval(() => setN(x => { if (x >= runs.length) clearInterval(t); return Math.min(x + 1, runs.length); }), 260); return () => clearInterval(t); }, [runs, reduce]);
  return <><Store view="hero" runs={runs.slice(0, n)} /><Store view="panel" runs={runs.slice(0, n)} /></>;
}

export function Shelf({ runs, total = 10, title, count, onPick }) {
  const waiting = total - runs.length, bad = runs.filter(r => r.invalid || r.choice === 'none').length;
  return (
    <section className="shelf" aria-label={title}>
      <header><div><h3>{title}</h3><span>{waiting ? (runs.length ? `Shopper ${runs.length + 1} of ${total} is choosing` : 'Shoppers are reading the listings') : bad ? `${bad} chose nothing or gave an invalid run` : `All ${total} have chosen. 0 invalid runs.`}</span></div>
        <p><b><NumberFlow value={count} /></b> of {total} chose Dewleaf</p></header>
      <Store runs={runs} total={total} onPick={onPick} />
    </section>);
}
