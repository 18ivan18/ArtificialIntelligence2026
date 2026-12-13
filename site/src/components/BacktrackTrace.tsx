import { useMemo, useState } from 'react';
import { australia, backtracking, COLOURS, queens, solve, type BtStep, type Csp, type Inference } from '../lib/csp';
import { AustraliaMap, ConstraintGraph, DomainChips } from './AustraliaView';
import { QueensBoard } from './QueensBoard';
import { StepControls, stepperKeys } from './StepControls';
import { StepLog } from './StepLog';
import { useStepper } from './useStepper';

/* backtracking_search from the notebook, one event at a time, with the three things it lets you
   swap: the variable choice (first unassigned, or MRV with degree as tie-break), the value order
   (as the domain lists them, or LCV) and the inference (none, forward checking, or MAC). The table
   underneath runs every combination on the same problem. */

const POOR = ['WA', 'NT', 'NSW', 'Q', 'SA', 'V', 'T'];
const PROBLEMS: Record<string, { label: string; make: () => Csp }> = {
  poor: { label: `Australia, order ${POOR.join(' ')}`, make: () => australia(POOR) },
  notebook: { label: `Australia, the notebook's order`, make: () => australia() },
  q4: { label: '4 queens', make: () => queens(4) },
  q5: { label: '5 queens', make: () => queens(5) },
  q6: { label: '6 queens', make: () => queens(6) },
  q8: { label: '8 queens', make: () => queens(8) },
};
const INFERENCE: [Inference, string][] = [['none', 'none'], ['fc', 'forward checking'], ['mac', 'MAC (AC-3)']];

function describe(csp: Csp, s: BtStep, inference: Inference): { text: string; kind: string } {
  const name = (v: number) => csp.names[v];
  const val = (x: number) => (csp.valueNames ? csp.valueNames[x] : `row ${x + 1}`);
  const e = s.event;
  const pruned = (removed: [number, number, number][]) => {
    const others = removed.filter(([w]) => e.kind !== 'assign' || w !== (e as { v: number }).v);
    if (!others.length) return inference === 'none' ? '' : ' Nothing to prune.';
    const by = new Map<number, number[]>();
    for (const [w, y] of others) by.set(w, [...(by.get(w) ?? []), y]);
    return ` ${inference === 'fc' ? 'Forward checking' : 'AC-3'} removes ${[...by].map(([w, ys]) => `${ys.map(val).join(', ')} from ${name(w)}`).join('; ')}.`;
  };
  switch (e.kind) {
    case 'select': return { text: `Next variable: ${name(e.v)} (${e.why}).`, kind: '' };
    case 'skip': return { text: `${name(e.v)} = ${val(e.value)} clashes with ${name(e.clash)} = ${val(e.value)}: skip it.`, kind: 'skip' };
    case 'assign': return { text: `${name(e.v)} = ${val(e.value)}.${pruned(e.removed)}`, kind: 'expand' };
    case 'wipeout': return { text: `${name(e.v)} = ${val(e.value)} leaves ${name(e.emptied)} with no values at all: a dead end, found before going deeper. Undo it.`, kind: 'skip' };
    case 'undo': return { text: `Undo ${name(e.v)} = ${val(e.value)} and put back what it pruned.`, kind: 'skip' };
    case 'fail': return { text: `No value of ${name(e.v)} works: back up to the variable before it.`, kind: 'skip' };
    case 'solved': return { text: `Solved, with ${s.assignments} assignments and ${s.backtracks} undone.`, kind: 'goal' };
    case 'unsolvable': return { text: `Every branch failed: no solution.`, kind: 'skip' };
  }
}

export default function BacktrackTrace() {
  const [problem, setProblem] = useState('poor');
  const [mrv, setMrv] = useState(false);
  const [lcv, setLcv] = useState(false);
  const [inference, setInference] = useState<Inference>('none');
  const csp = useMemo(() => PROBLEMS[problem].make(), [problem]);
  const run = useMemo(() => {
    const steps = [...backtracking(csp, { mrv, lcv, inference })];
    return { steps, notes: steps.map((s) => describe(csp, s, inference)) };
  }, [csp, mrv, lcv, inference]);
  const st = useStepper(run.steps, 900);
  const step = st.step;
  const isMap = problem === 'poor' || problem === 'notebook';
  const n = csp.names.length;
  const current = 'v' in step.event ? step.event.v : undefined;
  const table = useMemo(() => [false, true].flatMap((m) => [false, true].flatMap((l) => INFERENCE.map(([inf]) => ({ m, l, inf, ...solve(csp, { mrv: m, lcv: l, inference: inf }) })))), [csp]);
  const valName = (x: number) => (csp.valueNames ? csp.valueNames[x] : String(x + 1));
  const byName = (v: number, x: number) => { const w = step.removedBy.get(`${v}:${x}`); return w === undefined ? undefined : csp.names[w]; };

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(st)}>
      <div className="pg-options">
        <label className="param">problem
          <select value={problem} onChange={(e) => setProblem(e.target.value)}>
            {Object.entries(PROBLEMS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
          </select>
        </label>
        <label className="param"><input type="checkbox" checked={mrv} onChange={(e) => setMrv(e.target.checked)} /> MRV + degree</label>
        <label className="param"><input type="checkbox" checked={lcv} onChange={(e) => setLcv(e.target.checked)} /> LCV</label>
        <div className="segmented" role="radiogroup" aria-label="Inference">
          {INFERENCE.map(([k, label]) => <button key={k} type="button" role="radio" aria-checked={k === inference} onClick={() => setInference(k)}>{label}</button>)}
        </div>
      </div>
      <StepControls stepper={st} label="Backtracking" />
      <p className={`now ${run.notes[st.index].kind}`}>{run.notes[st.index].text}</p>
      <div className="bt-body">
        <div className="bt-view">
          {isMap ? (
            <div className="au-pair">
              <AustraliaMap colours={step.assignment} focus={current === undefined ? [] : [current]} />
              <ConstraintGraph colours={step.assignment} focus={current === undefined ? [] : [current]}
                caption={(i) => (step.assignment[i] === undefined ? `{${step.domains[i].map((x) => COLOURS[x][0]).join('')}}` : undefined)} />
            </div>
          ) : (
            <QueensBoard n={n} rows={step.assignment} focusCol={current}
              pruned={new Set([...step.removedBy.keys()].map((k) => k))}
              label={`${n}-queens board, ${step.assignment.filter((x) => x !== undefined).length} queens placed`} />
          )}
        </div>
        <div>
          <p className="stats">
            <span>assignments <b>{step.assignments}</b></span>
            <span>undone <b>{step.backtracks}</b></span>
          </p>
          <table className="frontier domains-table">
            <thead><tr><th>variable</th><th>domain{inference === 'none' ? '' : ' (struck: pruned, by whom)'}</th></tr></thead>
            <tbody>
              {(isMap ? csp.order : csp.names.map((_, i) => i)).map((v) => (
                <tr key={v} className={v === current ? 'current' : ''}>
                  <td>{csp.names[v]}{step.assignment[v] !== undefined && <> = <b>{valName(step.assignment[v]!)}</b></>}</td>
                  <td><DomainChips all={csp.domains[v]} kept={step.domains[v]} names={valName} removedBy={(x) => byName(v, x)} assigned={step.assignment[v]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!isMap && <p className="muted small-text">A queen's value is its row (1 = top). Crossed squares were pruned from an empty column's domain.</p>}
        </div>
      </div>
      <StepLog messages={run.notes.slice(0, st.index + 1).map((x) => x.text)} kinds={run.notes.slice(0, st.index + 1).map((x) => x.kind)} />
      <details className="bt-all">
        <summary>All twelve combinations on {PROBLEMS[problem].label}</summary>
        <table className="frontier">
          <thead><tr><th>variable</th><th>value</th><th>inference</th><th style={{ textAlign: 'right' }}>assignments</th><th style={{ textAlign: 'right' }}>undone</th></tr></thead>
          <tbody>
            {table.map((r) => (
              <tr key={`${r.m}${r.l}${r.inf}`} className={r.m === mrv && r.l === lcv && r.inf === inference ? 'current' : ''}>
                <td>{r.m ? 'MRV + degree' : 'first unassigned'}</td><td>{r.l ? 'LCV' : 'as listed'}</td><td>{INFERENCE.find(([k]) => k === r.inf)![1]}</td>
                <td style={{ textAlign: 'right' }}>{r.assignments}</td><td style={{ textAlign: 'right' }}>{r.backtracks}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
