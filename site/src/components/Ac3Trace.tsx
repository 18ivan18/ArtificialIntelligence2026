import { useMemo, useState } from 'react';
import { ac3, australia, AUSTRALIA, COLOURS, sudoku, type Ac3Step } from '../lib/csp';
import { ConstraintGraph, DomainChips } from './AustraliaView';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* AC-3 (the notebook's ac3) one deletion at a time. Two starting points: Australia after WA = red
   and Q = green, where forward checking is satisfied but arc consistency is not; and the notebook's
   sudoku, which AC-3 solves outright. Only arcs that delete something are steps; the count of arcs
   checked in between is shown. */

export const EASY_SUDOKU = [
  [5, 3, 0, 0, 7, 0, 0, 0, 0], [6, 0, 0, 1, 9, 5, 0, 0, 0], [0, 9, 8, 0, 0, 0, 0, 6, 0],
  [8, 0, 0, 0, 6, 0, 0, 0, 3], [4, 0, 0, 8, 0, 3, 0, 0, 1], [7, 0, 0, 0, 2, 0, 0, 0, 6],
  [0, 6, 0, 0, 0, 0, 2, 8, 0], [0, 0, 0, 4, 1, 9, 0, 0, 5], [0, 0, 0, 0, 8, 0, 0, 7, 9],
];

type Step = { kind: 'start'; domains: number[][]; queue: number } | ({ kind: 'arc'; total: number } & Ac3Step) | { kind: 'end'; ok: boolean; domains: number[][]; total: number };

function run(domains: number[][], csp: ReturnType<typeof australia>): Step[] {
  const out: Step[] = [{ kind: 'start', domains, queue: csp.order.reduce((s, v) => s + csp.neighbours[v].length, 0) }];
  const gen = ac3(csp, domains);
  let total = 0, r = gen.next(), last = domains;
  while (!r.done) { total += r.value.checked; last = r.value.domains; out.push({ kind: 'arc', total, ...r.value }); r = gen.next(); }
  out.push({ kind: 'end', ok: r.value, domains: last, total });
  return out;
}

// Australia after WA = red and Q = green, as forward checking leaves it.
const AU = australia();
const WA = AUSTRALIA.indexOf('WA'), Q = AUSTRALIA.indexOf('Q');
const AU_FC = (() => {
  const d = AU.domains.map((x) => [...x]);
  for (const [v, x] of [[WA, 0], [Q, 1]] as const) {
    d[v] = [x];
    for (const w of AU.neighbours[v]) if (w !== WA && w !== Q) d[w] = d[w].filter((y) => y !== x);
  }
  return d;
})();
const SU = sudoku(EASY_SUDOKU);

export default function Ac3Trace() {
  const [preset, setPreset] = useState<'australia' | 'sudoku'>('australia');
  const steps = useMemo(() => (preset === 'australia' ? run(AU_FC, AU) : run(SU.domains, SU)), [preset]);
  const st = useStepper(steps, preset === 'australia' ? 1400 : 120);
  const step = st.step;
  const domains = step.domains;
  const arc = step.kind === 'arc' ? step.arc : undefined;
  const csp = preset === 'australia' ? AU : SU;
  const candidates = domains.reduce((s, d) => s + d.length, 0);

  const message = (() => {
    const name = (v: number) => csp.names[v];
    const val = (x: number) => (preset === 'australia' ? COLOURS[x] : String(x));
    if (step.kind === 'start') return preset === 'australia'
      ? `WA = red and Q = green, with forward checking: NT and SA are down to {blue}, and no domain is empty, so forward checking sees nothing wrong. AC-3 starts with all ${step.queue} arcs in the queue.`
      : `The notebook's puzzle: ${candidates} candidate values across the grid. AC-3 starts with all ${step.queue} arcs (each square against each of its 20 peers).`;
    if (step.kind === 'arc') return `Arc ${name(step.arc[0])} → ${name(step.arc[1])}: ${step.removed.map(val).join(', ')} in ${name(step.arc[0])} has no partner left in ${name(step.arc[1])}, so delete it.${step.wipeout ? ` ${name(step.arc[0])} is now empty: the assignment so far cannot be completed.` : ` Re-queue the arcs into ${name(step.arc[0])}.`} (${step.checked} arc${step.checked === 1 ? '' : 's'} checked for this.)`;
    return step.ok
      ? `Queue empty after ${step.total} arcs. ${domains.every((d) => d.length === 1) ? 'Every square has exactly one value left: solved by propagation alone, without a single guess.' : 'Every arc is consistent.'}`
      : `AC-3 fails: a domain emptied. Under MAC the solver backtracks right here; forward checking would only find out after assigning NT or SA.`;
  })();

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(st)}>
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Starting point">
          <button type="button" role="radio" aria-checked={preset === 'australia'} onClick={() => setPreset('australia')}>Australia: WA = red, Q = green</button>
          <button type="button" role="radio" aria-checked={preset === 'sudoku'} onClick={() => setPreset('sudoku')}>the notebook's sudoku</button>
        </div>
      </div>
      <StepControls stepper={st} label="AC-3" />
      <p className={`now ${step.kind === 'end' ? (step.ok ? 'goal' : 'skip') : ''}`}>{message}</p>
      {preset === 'australia' ? (
        <div className="bt-body">
          <div className="bt-view">
            <ConstraintGraph colours={AUSTRALIA.map((_, i) => (domains[i].length === 1 ? domains[i][0] : undefined))} arc={arc}
              focus={arc ? [arc[0]] : []} edge={(a, b) => (arc && ((arc[0] === a && arc[1] === b) || (arc[0] === b && arc[1] === a)) ? 'arc' : 'ok')}
              caption={(i) => `{${domains[i].map((x) => COLOURS[x]).join(', ')}}`} />
          </div>
          <table className="frontier domains-table">
            <thead><tr><th>variable</th><th>domain</th></tr></thead>
            <tbody>
              {AU.order.map((v) => (
                <tr key={v} className={arc && arc[0] === v ? 'current' : ''}>
                  <td>{AUSTRALIA[v]}</td>
                  <td><DomainChips all={[0, 1, 2]} kept={domains[v]} names={(x) => COLOURS[x]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="sudoku-wrap">
          <div className="sudoku" role="img" aria-label={`Sudoku with ${candidates} candidate values left`}>
            {domains.map((d, v) => {
              const given = EASY_SUDOKU[Math.floor(v / 9)][v % 9] > 0;
              const cls = `${given ? 'given' : ''}${arc?.[0] === v ? ' x' : ''}${arc?.[1] === v ? ' y' : ''}${(v % 9) % 3 === 2 && v % 9 !== 8 ? ' br' : ''}${Math.floor(v / 9) % 3 === 2 && v < 72 ? ' bb' : ''}`;
              return (
                <div key={v} className={`cell ${cls}`}>
                  {d.length === 1 ? <span className="solo">{d[0]}</span> : (
                    <span className="pencil">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => <span key={x} className={step.kind === 'arc' && arc?.[0] === v && step.removed.includes(x) ? 'gone' : ''}>{d.includes(x) || (step.kind === 'arc' && arc?.[0] === v && step.removed.includes(x)) ? x : ''}</span>)}</span>
                  )}
                </div>
              );
            })}
          </div>
          <div>
            <p className="stats">
              <span>candidates <b>{candidates}</b></span>
              <span>squares solved <b>{domains.filter((d) => d.length === 1).length}</b> / 81</span>
              {step.kind !== 'start' && <span>arcs checked <b>{step.total}</b></span>}
            </p>
            <p className="muted small-text">Bold digits are the givens. The highlighted square is X of the arc X → Y being revised, the outlined one is Y.</p>
          </div>
        </div>
      )}
    </div>
  );
}
