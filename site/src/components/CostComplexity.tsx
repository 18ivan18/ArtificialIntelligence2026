import { useMemo, useState } from 'react';
import { accuracy, boxAt, ccpCrossValidate, ccpPath, growTree, leaves, weakLinks, type Point } from '../lib/cart';
import data from '../data/dt2d.json';
import { RegionPlot } from './RegionPlot';

/* Minimal cost-complexity pruning with R(T) = training error (the README's version). Raising α from 0
   collapses the weakest link, the test with the smallest g(t) = (R(t) − R(T_t)) / (|leaves(T_t)| − 1),
   again and again: a finite nested sequence from the full tree to the root. α is chosen by 5-fold
   cross-validation on the training set; the test set is only looked at afterwards. */

const TRAIN = data.train as Point[], TEST = data.test as Point[];
const N = TRAIN.length;
const W = 330, H = 220, PAD = { l: 36, r: 12, t: 12, b: 28 };
const r2 = (v: number) => Math.round(v * 100) / 100;

export default function CostComplexity() {
  const stages = useMemo(() => ccpPath(growTree(TRAIN, Infinity), N, 'error'), []);
  const curve = useMemo(() => {
    const cv = ccpCrossValidate(TRAIN, stages.map((s) => s.alpha));
    return stages.map((s, i) => ({ train: accuracy(s.tree, TRAIN), cv: cv[i], test: accuracy(s.tree, TEST) }));
  }, [stages]);
  const bestCv = curve.reduce((b, c, i) => (c.cv > curve[b].cv + 1e-12 ? i : b), 0);
  const [k, setK] = useState(0);
  const stage = stages[k];
  const next = stages[k + 1];
  const errors = Math.round((1 - accuracy(stage.tree, TRAIN)) * N);
  const L = leaves(stage.tree);
  const links = stage.tree.leaf ? [] : weakLinks(stage.tree, N, 'error');
  const weakest = next ? Math.min(...links.map((l) => l.g)) : 0;

  const x = (i: number) => r2(PAD.l + (i / (stages.length - 1)) * (W - PAD.l - PAD.r));
  const y = (v: number) => r2(PAD.t + (H - PAD.t - PAD.b) * (1 - (v - 0.5) / 0.5));
  const line = (key: 'train' | 'cv' | 'test') => curve.map((c, i) => `${x(i)},${y(c[key])}`).join(' ');

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">
          tree {k + 1} of {stages.length}: α = <b>{stage.alpha.toFixed(4)}</b>
          <input type="range" min={0} max={stages.length - 1} value={k} onChange={(e) => setK(Number(e.target.value))} aria-label="Stage of the pruning sequence" />
        </label>
        <button type="button" className="btn" onClick={() => setK(bestCv)}>best by cross-validation</button>
      </div>
      <div className="regions-body">
        <RegionPlot tree={stage.tree} points={TRAIN} outline={next ? next.cut.map((p) => boxAt(stage.tree, p)) : []} label={`Pruned tree with ${L} leaves`} />
        <div>
          <p className="now">
            R<sub>α</sub>(T) = R(T) + α·|leaves| = {errors}/{N} + {stage.alpha.toFixed(4)} × {L} = <b>{(errors / N + stage.alpha * L).toFixed(4)}</b>
          </p>
          <p className="muted small-text">
            {next
              ? `Weakest link (dashed): g = ${weakest.toFixed(4)}, i.e. collapsing it costs ${(weakest * N).toFixed(2)} training error${Math.abs(weakest * N - 1) < 1e-9 ? '' : 's'} per leaf removed. Once α reaches that, the smaller tree is cheaper. ${next.cut.length > 1 ? `${next.cut.length} links tie and go together.` : ''}`
              : 'Only the root is left: the tree predicts the majority class everywhere.'}
          </p>
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Training, cross-validated and test accuracy along the pruning sequence">
            {[0.5, 0.75, 1].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 6} y={y(v)}>{v}</text></g>)}
            <polyline points={line('train')} className="acc-line train" />
            <polyline points={line('test')} className="acc-line test" />
            <polyline points={line('cv')} className="acc-line cv" />
            <line x1={x(k)} x2={x(k)} y1={PAD.t} y2={H - PAD.b} className="ec-cursor" />
            <circle cx={x(bestCv)} cy={y(curve[bestCv].cv)} r={4} className="acc-best cv" />
            <text className="axis-label" x={PAD.l} y={H - 8}>{leaves(stages[0].tree)} leaves</text>
            <text className="axis-label end" x={W - PAD.r} y={H - 8}>1 leaf</text>
          </svg>
          <ul className="legend">
            <li><span className="swatch line train-l" />training</li>
            <li><span className="swatch line cv-l" />5-fold cross-validation (picks α)</li>
            <li><span className="swatch line test-l" />test</li>
          </ul>
          <p className="stats">
            <span><b>{L}</b> {L === 1 ? 'leaf' : 'leaves'}</span>
            <span>train <b>{curve[k].train.toFixed(3)}</b></span>
            <span>CV <b>{curve[k].cv.toFixed(3)}</b></span>
            <span>test <b>{curve[k].test.toFixed(3)}</b></span>
          </p>
        </div>
      </div>
    </div>
  );
}
