import { useState } from 'react';
import { AUSTRALIA, AUSTRALIA_BORDERS, COLOURS } from '../lib/csp';
import { AustraliaMap, ConstraintGraph } from './AustraliaView';

/* Colour the map by hand. The map and the constraint graph are two drawings of the same CSP: a
   region is a variable, a shared border a constraint. The README's vocabulary is computed live:
   an assignment is complete, consistent, both (a solution) or neither. The unary constraint
   SA ≠ green shrinks one domain once, before anything else. */

const SOLUTION = [0, 1, 2, 0, 1, 0, 1]; // WA NT SA Q NSW V T; SA is blue, so it also satisfies SA ≠ green
const idx = (r: string) => AUSTRALIA.indexOf(r);
const SA = idx('SA');

export default function MapColouring() {
  const [colours, setColours] = useState<(number | undefined)[]>(AUSTRALIA.map(() => undefined));
  const [unary, setUnary] = useState(false);
  const domain = (v: number) => (unary && v === SA ? [0, 2] : [0, 1, 2]);
  const pick = (v: number) => setColours((cs) => {
    const d = domain(v), at = cs[v] === undefined ? -1 : d.indexOf(cs[v]!);
    const next = at + 1 < d.length ? d[at + 1] : undefined;
    return cs.map((c, i) => (i === v ? next : c));
  });
  const violated = AUSTRALIA_BORDERS.filter(([a, b]) => colours[idx(a)] !== undefined && colours[idx(a)] === colours[idx(b)]);
  const unaryBroken = unary && colours[SA] === 1;
  const assigned = colours.filter((c) => c !== undefined).length;
  const complete = assigned === AUSTRALIA.length, consistent = !violated.length && !unaryBroken;

  return (
    <div className="playground">
      <div className="pg-options">
        <button type="button" className="btn" onClick={() => setColours(AUSTRALIA.map(() => undefined))}>clear</button>
        <button type="button" className="btn" onClick={() => setColours(SOLUTION)}>show a solution</button>
        <label className="param">
          <input type="checkbox" checked={unary} onChange={(e) => { setUnary(e.target.checked); if (e.target.checked && colours[SA] === 1) setColours((cs) => cs.map((c, i) => (i === SA ? undefined : c))); }} />
          add the unary constraint SA ≠ green
        </label>
      </div>
      <p className="muted small-text">Click a region or a node to cycle its colour: {domain(0).map((c) => COLOURS[c]).join(' → ')} → none.{unary && ' SA skips green: a unary constraint just removes it from SA’s domain, once.'}</p>
      <div className="au-pair">
        <AustraliaMap colours={colours} onPick={pick} />
        <ConstraintGraph colours={colours} onPick={pick} caption={(i) => (colours[i] === undefined ? (unary && i === SA ? '{red, blue}' : undefined) : COLOURS[colours[i]!])} />
      </div>
      <p className="stats">
        <span>assigned <b>{assigned}</b> of 7</span>
        <span><b>{complete ? 'complete' : 'partial'}</b></span>
        <span><b>{consistent ? 'consistent' : 'inconsistent'}</b></span>
        <span className={complete && consistent ? "badge good" : ""}>{complete && consistent ? 'a solution' : `${9 - violated.length} of 9 borders satisfied`}</span>
      </p>
      {violated.length > 0 && <p className="muted small-text">Violated: {violated.map(([a, b]) => `${a} = ${b} = ${COLOURS[colours[idx(a)]!]}`).join(', ')}.</p>}
      <p className="muted small-text">T has no edges: Tasmania is an island, a variable with no constraints at all, and any colour will do.</p>
    </div>
  );
}
