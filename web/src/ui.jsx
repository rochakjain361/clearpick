import React from 'react';
import { Badge, Button } from '@razorpay/blade/components';
import { STATUS } from '../../shared/engine.js';
export const StatusBadge = ({ status, size = 'medium' }) => <Badge size={size} color={{ fix: 'positive', position: 'notice', unclear: 'notice', hurts: 'negative', nofix: 'neutral', winning: 'information' }[status]}>{STATUS[status]}</Badge>;
export const Pips = ({ won, of = 10, label }) => <span className="pips" role="img" aria-label={label || `Dewleaf chosen ${won} of ${of} times`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < won ? 'on' : ''} />)}</span>;
export const Why = ({ children }) => <p className="matters"><b>Why this matters</b>{children}</p>;
/** Detail that a first-time viewer can skip. */
export const More = ({ label, open, children }) => <details className="more" open={open || undefined}><summary>{label}</summary><div>{children}</div></details>;
/** Who does what on this step. */
export const Did = ({ ai, code, you }) => <ul className="did" aria-label="Who does what"><li><b>AI</b>{ai}</li><li><b>Fixed code</b>{code}</li>{you && <li><b>You</b>{you}</li>}</ul>;
const CHECK = { pass: ['positive', 'Pass'], fail: ['negative', 'Fail'], none: ['neutral', 'Not tested'] };
export const Check = ({ status, none = 'Not tested' }) => <Badge size="medium" color={CHECK[status][0]}>{status === 'none' ? none : CHECK[status][1]}</Badge>;
/** Marks `part` inside `text`. */
export function Mark({ text, part, className }) {
  const i = part ? text.toLowerCase().indexOf(part.toLowerCase().trim()) : -1;
  return i < 0 ? text : <>{text.slice(0, i)}<mark className={className}>{text.slice(i, i + part.trim().length)}</mark>{text.slice(i + part.trim().length)}</>;
}
export const Listing = ({ p, name, tag, tone, children, footer }) => (
  <article className={`listing ${tone || ''}`}>
    <div className="pic"><img src={`packs/${p.id}.webp`} alt="" width="480" height="955" /></div>
    <div className="body">{tag && <span className="tag">{tag}</span>}<h3>{name}</h3><p className="meta">{p.title.match(/SPF.*/)[0]} · {p.size} · ₹{p.price}</p><p className="desc">{children}</p>{footer}</div>
  </article>);
export const Actions = ({ children }) => <div className="actions">{children}</div>;
export const Back = ({ onClick, children = 'Back' }) => <Button variant="tertiary" onClick={onClick}>{children}</Button>;
