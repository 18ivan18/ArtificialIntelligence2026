import { useMemo, useState, type ReactElement } from 'react';
import { cycles, pmxChild, type PmxStep } from '../lib/ga';
import { PyRandom } from '../lib/pyrandom';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

type Op = 'broken' | 'pmx' | 'cycle';

const README = {
  pmx: [[1, 2, 3, 4, 5, 6, 7, 8, 9], [4, 5, 2, 1, 8, 7, 6, 9, 3]],
  cycle: [[1, 2, 3, 4, 5, 6, 7, 8], [2, 4, 6, 8, 7, 5, 3, 1]],
};

interface CycleStep { done: number; child: (number | null)[]; note: string }

function* cycleSteps(a: number[], b: number[]): Generator<CycleStep> {
  const cs = cycles(a, b);
  const child: (number | null)[] = Array(a.length).fill(null);
  yield { done: 0, child: [...child], note: `Start at position 0 and follow the parents: the value below in parent 2 is where to look next in parent 1. There are ${cs.length} cycles.` };
  for (let c = 0; c < cs.length; c++) {
    const from = c % 2 === 0 ? a : b;
    for (const p of cs[c]) child[p] = from[p];
    const path = cs[c].map((p) => a[p]).join(' → ');
    yield { done: c + 1, child: [...child], note: `Cycle ${c + 1}: ${path} → back to ${a[cs[c][0]]}, positions ${cs[c].join(', ')}. Child 1 takes them from parent ${c % 2 === 0 ? 1 : 2}.` };
  }
}

function Cells({ values, cls, label }: { values: (number | null)[]; cls?: (p: number) => string; label: string }): ReactElement {
  return (
    <div className="xo-row">
      <span className="xo-label">{label}</span>
      <span className="genes">{values.map((v, p) => <span key={p} className={`gene perm ${cls?.(p) ?? ''}`}>{v ?? ''}</span>)}</span>
    </div>
  );
}

export default function PermutationCrossover(): ReactElement {
  const [op, setOp] = useState<Op>('pmx');
  const [parents, setParents] = useState<Record<'pmx' | 'cycle', number[][]>>(README);
  const [seed, setSeed] = useState(1);
  const [i, setI] = useState(3);
  const [j, setJ] = useState(6);
  const [cut, setCut] = useState(4);
  const [childNo, setChildNo] = useState<1 | 2>(1);

  const [a, b] = op === 'cycle' ? parents.cycle : parents.pmx;
  const n = a.length;
  const lo = Math.min(i, j), hi = Math.max(i, j);
  const pmxSteps = useMemo(() => [...(childNo === 1 ? pmxChild(b, a, lo, hi) : pmxChild(a, b, lo, hi))], [a, b, lo, hi, childNo]);
  const cSteps = useMemo(() => [...cycleSteps(a, b)], [a, b]);
  const steps: (PmxStep | CycleStep)[] = op === 'cycle' ? cSteps : pmxSteps;
  const st = useStepper<PmxStep | CycleStep>(steps, 900);

  const shuffle = (): void => {
    const r = new PyRandom(seed);
    setSeed(seed + 1);
    const m = op === 'cycle' ? 8 : 9;
    const range = Array.from({ length: m }, (_, q) => q + 1);
    setParents({ ...parents, [op === 'cycle' ? 'cycle' : 'pmx']: [r.sample(range, m), r.sample(range, m)] });
  };

  const brokenChildren = [[...a.slice(0, cut), ...b.slice(cut)], [...b.slice(0, cut), ...a.slice(cut)]];
  const dupes = (c: number[]): Set<number> => new Set(c.filter((v, p) => c.indexOf(v) !== p));
  const missing = (c: number[]): number[] => a.filter((v) => !c.includes(v));

  let body: ReactElement;
  if (op === 'broken') {
    body = (
      <>
        <div className="pg-options" style={{ marginTop: '0.7rem' }}>
          <label className="param">point <b>{cut}</b>
            <input type="range" min={1} max={n - 1} value={cut} onChange={(e) => setCut(Number(e.target.value))} />
          </label>
        </div>
        <div className="xo-rows">
          <Cells values={a} label="parent 1" cls={(p) => (p < cut ? 'm' : '')} />
          <Cells values={b} label="parent 2" cls={(p) => (p >= cut ? 'f' : '')} />
          {brokenChildren.map((c, k) => {
            const d = dupes(c);
            return <Cells key={k} values={c} label={`child ${k + 1}`} cls={(p) => `${(p < cut) === (k === 0) ? 'm' : 'f'}${d.has(c[p]) ? ' dup' : ''}`} />;
          })}
        </div>
        <p className="stats">{brokenChildren.map((c, k) => {
          const miss = missing(c);
          return <span key={k}>child {k + 1}: {miss.length ? <>repeats <b>{[...dupes(c)].join(', ')}</b>, never visits <b>{miss.join(', ')}</b></> : <b>a valid permutation (by luck)</b>}</span>;
        })}</p>
      </>
    );
  } else if (op === 'pmx') {
    const s = st.step as PmxStep;
    const primary = childNo === 1 ? b : a, secondary = childNo === 1 ? a : b;
    const message = s.note === 'segment' ? `Copy parent ${childNo === 1 ? 2 : 1}'s middle, positions ${lo} to ${hi - 1}. The segments pair values up: ${primary.slice(lo, hi).map((v, q) => `${v}↔${secondary[lo + q]}`).join(', ')}.`
      : s.note === 'copy' ? `Position ${s.position}: parent ${childNo === 1 ? 1 : 2} has ${s.chain[0]}, which is not in the segment, so copy it.`
      : s.note === 'map' ? `Position ${s.position}: parent ${childNo === 1 ? 1 : 2} has ${s.chain[0]}, already in the segment. Follow the mapping ${s.chain.join(' → ')} until a value that is free.`
      : `Done. Every value appears once: ${(s.child as number[]).join(' ')}.`;
    body = (
      <>
        <div className="pg-options" style={{ marginTop: '0.7rem' }}>
          <label className="param">segment from <b>{lo}</b>
            <input type="range" min={0} max={n} value={i} onChange={(e) => setI(Number(e.target.value))} />
          </label>
          <label className="param">to <b>{hi}</b>
            <input type="range" min={0} max={n} value={j} onChange={(e) => setJ(Number(e.target.value))} />
          </label>
          <div className="segmented" role="radiogroup" aria-label="Child">
            {([1, 2] as const).map((c) => <button key={c} type="button" role="radio" aria-checked={c === childNo} onClick={() => setChildNo(c)}>child {c}</button>)}
          </div>
        </div>
        <StepControls stepper={st} label="PMX" />
        <p className={`now${s.note === 'done' ? ' goal' : ''}`}>{message}</p>
        <div className="xo-rows">
          <Cells values={a} label="parent 1" cls={(p) => `${p >= lo && p < hi ? 'seg' : ''}${childNo === 1 && s.chain.includes(a[p]) ? ' hi' : ''}`} />
          <Cells values={b} label="parent 2" cls={(p) => `${p >= lo && p < hi ? 'seg' : ''}${childNo === 2 && s.chain.includes(b[p]) ? ' hi' : ''}`} />
          <Cells values={s.child} label={`child ${childNo}`} cls={(p) => `${p >= lo && p < hi ? (childNo === 1 ? 'f' : 'm') : s.child[p] === null ? '' : s.child[p] === secondary[p] ? (childNo === 1 ? 'm' : 'f') : 'mapped'}${p === s.position ? ' now-cell' : ''}`} />
        </div>
      </>
    );
  } else {
    const s = st.step as CycleStep;
    const cs = cycles(a, b);
    const cycleOf = (p: number): number => cs.findIndex((c) => c.includes(p));
    const shown = (p: number): string => (cycleOf(p) < s.done ? `cyc${cycleOf(p) % 4}` : '');
    const child2 = s.child.map((v, p) => (v === null ? null : v === a[p] ? b[p] : a[p]));
    body = (
      <>
        <StepControls stepper={st} label="Cycle crossover" />
        <p className={`now${s.done === cs.length ? ' goal' : ''}`}>{s.note}</p>
        <div className="xo-rows">
          <Cells values={a.map((_, p) => p)} label="position" cls={() => 'pos'} />
          <Cells values={a} label="parent 1" cls={shown} />
          <Cells values={b} label="parent 2" cls={shown} />
          <Cells values={s.child} label="child 1" cls={(p) => (s.child[p] === null ? '' : cycleOf(p) % 2 === 0 ? 'm' : 'f')} />
          <Cells values={child2} label="child 2" cls={(p) => (child2[p] === null ? '' : cycleOf(p) % 2 === 0 ? 'f' : 'm')} />
        </div>
        <p className="muted small-text">Every position of a child holds the value one of its parents had at that very position, which is what cycle crossover preserves.</p>
      </>
    );
  }

  return (
    <div className="playground" tabIndex={-1} onKeyDown={op === 'broken' ? undefined : stepperKeys(st)}>
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Operator">
          {([['broken', 'one-point on a permutation'], ['pmx', 'PMX'], ['cycle', 'cycle']] as const).map(([o, label]) => (
            <button key={o} type="button" role="radio" aria-checked={o === op} onClick={() => setOp(o)}>{label}</button>
          ))}
        </div>
        <button type="button" className="btn" onClick={shuffle}>random parents</button>
        <button type="button" className="btn" onClick={() => setParents(README)}>the README's parents</button>
      </div>
      {body}
      <ul className="legend">
        <li><span className="gene m">1</span> from parent 1</li>
        <li><span className="gene f">1</span> from parent 2</li>
        {op === 'pmx' && <li><span className="gene mapped">1</span> reached through the mapping</li>}
        {op === 'broken' && <li><span className="gene dup">1</span> repeated</li>}
      </ul>
    </div>
  );
}
