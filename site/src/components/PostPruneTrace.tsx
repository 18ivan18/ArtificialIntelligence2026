import { useMemo, useState } from 'react';
import {
  accuracy, boxAt, chi2Trace, CHI2_CRITICAL, growTree, leaves, nodeAt, reaching, reducedErrorPrune,
  type CartNode, type Chi2Detail, type Point, type PruneStep, type ReducedErrorDetail,
} from '../lib/cart';
import data from '../data/dt2d.json';
import { StepControls, stepperKeys } from './StepControls';
import { RegionPlot } from './RegionPlot';
import { useStepper } from './useStepper';

/* Post-pruning, one decision at a time, bottom-up. Reduced-error pruning grows on 120 of the 180
   training points and judges each test on the other 60; χ² pruning grows on all 180 and asks whether
   a test over two leaves splits the classes more unevenly than chance would. */

const TRAIN = data.train as Point[], TEST = data.test as Point[];
const GROW = TRAIN.slice(0, 120), VALIDATION = TRAIN.slice(120);
type Method = 'reduced' | 'chi2';
type Step =
  | { kind: 'start'; tree: CartNode }
  | { kind: 'done'; tree: CartNode; from: number }
  | { kind: 'reduced'; s: PruneStep<ReducedErrorDetail> }
  | { kind: 'chi2'; s: PruneStep<Chi2Detail> };

const side = (path: string, tree: CartNode) => {
  const n = nodeAt(tree, path.slice(0, -1)) as Extract<CartNode, { leaf: false }>;
  return `${n.feature === 0 ? 'x' : 'y'} ${path.endsWith('L') ? '≤' : '>'} ${n.threshold.toFixed(3)}`;
};
const where = (path: string, tree: CartNode) => (path ? `the test at depth ${path.length} (reached by ${side(path, tree)})` : 'the root');
const cls = (c: 0 | 1) => (c ? 'orange' : 'blue');

export default function PostPruneTrace() {
  const [method, setMethod] = useState<Method>('reduced');
  const [alpha, setAlpha] = useState(0.05);
  const steps = useMemo<Step[]>(() => {
    if (method === 'reduced') {
      const grown = growTree(GROW, Infinity);
      const r = reducedErrorPrune(grown, VALIDATION);
      return [{ kind: 'start', tree: grown }, ...r.steps.map((s) => ({ kind: 'reduced' as const, s })), { kind: 'done', tree: r.tree, from: leaves(grown) }];
    }
    const grown = growTree(TRAIN, Infinity);
    const r = chi2Trace(grown, CHI2_CRITICAL.find(([a]) => a === alpha)![1]);
    return [{ kind: 'start', tree: grown }, ...r.steps.map((s) => ({ kind: 'chi2' as const, s })), { kind: 'done', tree: r.tree, from: leaves(grown) }];
  }, [method, alpha]);
  const st = useStepper(steps, 1100);
  const step = st.step;
  const tree = step.kind === 'start' || step.kind === 'done' ? step.tree : step.s.before;
  const judged = step.kind === 'reduced' || step.kind === 'chi2' ? step.s.path : null;
  const box = judged === null ? null : boxAt(tree, judged);
  const shown = method === 'reduced' ? VALIDATION : TRAIN;
  const inside = judged === null ? null : new Set(reaching(tree, judged, shown));

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(st)}>
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Pruning method">
          <button type="button" role="radio" aria-checked={method === 'reduced'} onClick={() => setMethod('reduced')}>reduced-error</button>
          <button type="button" role="radio" aria-checked={method === 'chi2'} onClick={() => setMethod('chi2')}>χ² test</button>
        </div>
        {method === 'chi2' && (
          <label className="param">
            significance
            <select value={alpha} onChange={(e) => setAlpha(Number(e.target.value))}>
              {CHI2_CRITICAL.map(([a, c]) => <option key={a} value={a}>α = {a} (keep if Δ ≥ {c})</option>)}
            </select>
          </label>
        )}
      </div>
      <StepControls stepper={st} label="Pruning" />
      <div className="regions-body">
        <RegionPlot tree={tree} points={shown} outline={box ? [box] : []} dim={inside ? (p) => !inside.has(p) : undefined} label={`Tree with ${leaves(tree)} leaves`} />
        <div>
          {step.kind === 'start' && (
            <p className="now">
              {method === 'reduced'
                ? `Grown to purity on 120 of the 180 training points: ${leaves(tree)} leaves. The other 60 are held out as a validation set (the points drawn). Each test is judged bottom-up, children before parents.`
                : `Grown to purity on all 180 training points: ${leaves(tree)} leaves. No validation set is needed. Only tests whose two branches are both leaves are judged; collapsing them may expose their parent.`}
            </p>
          )}
          {step.kind === 'reduced' && <ReducedPanel s={step.s} />}
          {step.kind === 'chi2' && <Chi2Panel s={step.s} />}
          {step.kind === 'done' && (
            <p className="now goal">
              Done: {step.from} leaves pruned to {leaves(tree)}.{' '}
              {method === 'reduced' ? 'No test left that a leaf could replace without losing validation points.' : `Every remaining test over two leaves splits the classes significantly at α = ${alpha}.`}
            </p>
          )}
          {judged !== null && <p className="muted small-text">Judging {where(judged, tree)}, the dashed box.</p>}
          <p className="stats">
            <span><b>{leaves(tree)}</b> {leaves(tree) === 1 ? 'leaf' : 'leaves'}</span>
            {method === 'reduced' && <span>validation <b>{accuracy(tree, VALIDATION).toFixed(3)}</b></span>}
            <span>{method === 'reduced' ? 'grow set' : 'train'} <b>{accuracy(tree, method === 'reduced' ? GROW : TRAIN).toFixed(3)}</b></span>
            <span>test <b>{accuracy(tree, TEST).toFixed(3)}</b></span>
          </p>
        </div>
      </div>
    </div>
  );
}

function ReducedPanel({ s }: { s: PruneStep<ReducedErrorDetail> }) {
  const d = s.detail;
  return (
    <>
      <p className={`now ${s.collapse ? 'goal' : 'skip'}`}>
        {d.reached === 0
          ? `No validation point reaches this test, so a leaf cannot do worse: collapse it into a ${cls(d.leafLabel)} leaf.`
          : `${d.reached} validation point${d.reached === 1 ? '' : 's'} reach this test. The subtree gets ${d.subtreeCorrect} right, a single ${cls(d.leafLabel)} leaf would get ${d.leafCorrect} right: `}
        {d.reached > 0 && <b>{s.collapse ? (d.leafCorrect > d.subtreeCorrect ? 'collapse, the leaf is better' : 'collapse, no worse and simpler') : 'keep, the test earns its place'}</b>}
      </p>
    </>
  );
}

function Chi2Panel({ s }: { s: PruneStep<Chi2Detail> }) {
  const d = s.detail;
  return (
    <>
      <table className="frontier chi-table">
        <thead><tr><th>branch</th><th>blue</th><th>expected</th><th>orange</th><th>expected</th></tr></thead>
        <tbody>
          {d.branches.map((b, i) => (
            <tr key={i}><td>{i ? 'right / above' : 'left / below'}</td><td>{b.counts[0]}</td><td>{b.expected[0].toFixed(2)}</td><td>{b.counts[1]}</td><td>{b.expected[1].toFixed(2)}</td></tr>
          ))}
        </tbody>
      </table>
      <p className={`now ${s.collapse ? 'goal' : 'skip'}`}>
        Expected = what each branch would hold if the test were irrelevant, the parent's proportions scaled to its size. Δ = <b>{d.delta.toFixed(3)}</b>{' '}
        {s.collapse ? `< ${d.critical}: no better than chance, ` : `≥ ${d.critical}: significant, `}
        <b>{s.collapse ? 'collapse' : 'keep'}</b>.
      </p>
    </>
  );
}
