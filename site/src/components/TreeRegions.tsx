import { useMemo, useState } from 'react';
import { accuracy, depthOf, growTree, leaves, regions, type Criterion, type Point } from '../lib/cart';
import data from '../data/dt2d.json';

/* A tree on two numeric features, drawn as the regions it carves. Deeper trees fit the training
   points ever better and the test points worse (the pruning widgets below start from here). The data: points inside a circle are class 1, with 12% of the labels flipped. */

const TRAIN = data.train as Point[], TEST = data.test as Point[];
const DEPTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, Infinity];
const S = 300;
const W = 330, H = 220, PAD = { l: 36, r: 12, t: 12, b: 28 };

export default function TreeRegions() {
  const [di, setDi] = useState(3);
  const [criterion, setCriterion] = useState<Criterion>('entropy');
  const [show, setShow] = useState<'train' | 'test'>('train');

  const curve = useMemo(() => DEPTHS.map((d) => { const t = growTree(TRAIN, d, criterion); return { train: accuracy(t, TRAIN), test: accuracy(t, TEST) }; }), [criterion]);
  const tree = useMemo(() => growTree(TRAIN, DEPTHS[di], criterion), [di, criterion]);
  const pts = show === 'train' ? TRAIN : TEST;
  const x = (i: number) => PAD.l + (i / (DEPTHS.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => Math.round((PAD.t + (H - PAD.t - PAD.b) * (1 - (v - 0.5) / 0.5)) * 100) / 100;
  const bestTest = curve.reduce((b, c, i) => (c.test > curve[b].test ? i : b), 0);

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">max depth = <b>{DEPTHS[di] === Infinity ? '∞' : DEPTHS[di]}</b><input type="range" min={0} max={DEPTHS.length - 1} value={di} onChange={(e) => setDi(Number(e.target.value))} /></label>
        <div className="segmented" role="radiogroup" aria-label="Impurity">
          {(['entropy', 'gini'] as const).map((c) => <button key={c} type="button" role="radio" aria-checked={c === criterion} onClick={() => setCriterion(c)}>{c}</button>)}
        </div>
        <div className="segmented" role="radiogroup" aria-label="Points shown">
          {(['train', 'test'] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={v === show} onClick={() => setShow(v)}>{v} points</button>)}
        </div>
      </div>
      <div className="regions-body">
        <svg className="regions" viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`Decision regions of a tree with ${leaves(tree)} leaves`}>
          {regions(tree).map((r, i) => <rect key={i} x={r.x0 * S} y={(1 - r.y1) * S} width={(r.x1 - r.x0) * S} height={(r.y1 - r.y0) * S} className={`rg-cell c${r.label}`} />)}
          {pts.map((p, i) => <circle key={i} cx={p[0] * S} cy={(1 - p[1]) * S} r={3.6} className={`rg-pt c${p[2]}`} />)}
        </svg>
        <div>
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Training and test accuracy against maximum depth">
            {[0.5, 0.75, 1].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 6} y={y(v)}>{v}</text></g>)}
            <polyline points={curve.map((c, i) => `${x(i)},${y(c.train)}`).join(' ')} className="acc-line train" />
            <polyline points={curve.map((c, i) => `${x(i)},${y(c.test)}`).join(' ')} className="acc-line test" />
            <line x1={x(di)} x2={x(di)} y1={PAD.t} y2={H - PAD.b} className="ec-cursor" />
            <circle cx={x(bestTest)} cy={y(curve[bestTest].test)} r={4} className="acc-best" />
            <text className="axis-label" x={PAD.l} y={H - 8}>depth 1</text>
            <text className="axis-label end" x={W - PAD.r} y={H - 8}>∞</text>
          </svg>
          <ul className="legend">
            <li><span className="swatch line train-l" />training accuracy</li>
            <li><span className="swatch line test-l" />test accuracy</li>
          </ul>
          <p className="stats">
            <span><b>{leaves(tree)}</b> leaves, depth <b>{depthOf(tree)}</b></span>
            <span>train <b>{accuracy(tree, TRAIN).toFixed(3)}</b></span>
            <span>test <b>{accuracy(tree, TEST).toFixed(3)}</b></span>
          </p>
        </div>
      </div>
    </div>
  );
}
