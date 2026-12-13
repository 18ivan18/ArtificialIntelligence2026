import { useState } from 'react';
import ref from '../lib/__fixtures__/knn.json';

/* Choosing k on the wine data (all thirteen features, standardised), from the notebook: the ten
   fold scores of one 10-fold cross-validation, their mean, the mean over twenty different shuffles,
   training accuracy, and the test set that must not be used to choose. */

const W = 560, H = 270, PAD = { l: 40, r: 14, t: 12, b: 30 };
const r2 = (v: number) => Math.round(v * 100) / 100;
const KS = ref.kValues;
const x = (i: number) => r2(PAD.l + 20 + (i / (KS.length - 1)) * (W - PAD.l - PAD.r - 40));
const y = (a: number) => r2(PAD.t + (1 - (a - 0.75) / 0.25) * (H - PAD.t - PAD.b));
const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
const LAYERS = [['folds', 'the ten fold scores'], ['single', 'one run of 10-fold CV'], ['repeated', 'mean of 20 runs'], ['train', 'training accuracy'], ['test', 'test accuracy']] as const;
type Layer = (typeof LAYERS)[number][0];

export default function KChoice() {
  const [on, setOn] = useState<Record<Layer, boolean>>({ folds: true, single: true, repeated: false, train: false, test: false });
  const single = ref.cv.map((r) => mean(r.folds));
  const best = (vals: number[]) => KS[vals.indexOf(Math.max(...vals))];
  const line = (vals: number[]) => vals.map((v, i) => `${x(i)},${y(v)}`).join(' ');

  return (
    <div className="playground">
      <div className="pg-options">
        {LAYERS.map(([key, label]) => (
          <label key={key} className="param"><input type="checkbox" checked={on[key]} onChange={(e) => setOn({ ...on, [key]: e.target.checked })} /> {label}</label>
        ))}
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cross-validated accuracy against k">
        {[0.75, 0.8, 0.85, 0.9, 0.95, 1].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 5} y={y(v)}>{v}</text></g>)}
        {KS.map((k, i) => <text key={k} x={x(i)} y={H - 10} className="axis-label" textAnchor="middle">{k}</text>)}
        {on.folds && ref.cv.map((r, i) => r.folds.map((f, j) => <circle key={`${i}-${j}`} cx={r2(x(i) + (j - 4.5) * 2.2)} cy={y(f)} r={3} className="fold-dot" />))}
        {on.train && <polyline points={line(ref.cv.map((r) => r.train))} className="acc-line train" />}
        {on.test && <polyline points={line(ref.cv.map((r) => r.test))} className="acc-line test" />}
        {on.single && <polyline points={line(single)} className="acc-line single" />}
        {on.repeated && (
          <>
            <polyline points={line(ref.repeated.map((r) => r.mean))} className="acc-line mean20" />
            {ref.repeated.map((r, i) => <line key={i} x1={x(i)} x2={x(i)} y1={y(r.mean - r.sd)} y2={y(r.mean + r.sd)} className="fold-bar" />)}
          </>
        )}
        <text x={PAD.l - 5} y={H - 10} textAnchor="end" className="axis-label">k</text>
      </svg>
      <ul className="legend">
        <li><svg viewBox="0 0 10 10"><circle cx={5} cy={5} r={3} className="fold-dot" /></svg>one fold (14 or 15 bottles)</li>
        <li><span className="swatch line" style={{ background: 'var(--ink-soft)' }} />one run: best k = {best(single)}</li>
        <li><span className="swatch line mean20" />20 runs, ± their spread: best k = {best(ref.repeated.map((r) => r.mean))}</li>
        <li><span className="swatch line train-l" />training</li>
        <li><span className="swatch line test-l" />test (36 bottles)</li>
      </ul>
      <p className="muted small-text">
        Look at the dots first. One fold holds 14 or 15 bottles, so a single mistake moves its score by about 7 points, and the folds
        of one k spread over a wider range than the means of different k differ. One run of cross-validation therefore ranks k mostly
        by noise; twenty runs with different shuffles average that out (the bars are the spread of those twenty means), and a real
        shape appears: rising from k = 1, best in the twenties, falling by k = 51. The test line is shown for completeness. Choosing k by
        it would make it a validation score and leave nothing honest to report.
      </p>
    </div>
  );
}
