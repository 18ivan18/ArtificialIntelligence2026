import { useMemo, useState } from 'react';
import { accuracy, classify, minkowski, type Vec } from '../lib/knn';
import { CLASSES, pair } from '../data/wineData';

/* kNN on two of the wine measurements (standardised with the training bottles): the decision
   regions for any k, metric and weighting; click anywhere to classify a point and see its
   neighbours and their vote; and accuracy against k, on the training bottles and on the 36 held out. */

const P = pair('flavanoids', 'color_intensity');
const ALL = [...P.train, ...P.test];
const pad = 0.35;
const X0 = Math.min(...ALL.map((v) => v[0])) - pad, X1 = Math.max(...ALL.map((v) => v[0])) + pad;
const Y0 = Math.min(...ALL.map((v) => v[1])) - pad, Y1 = Math.max(...ALL.map((v) => v[1])) + pad;
const S = 360, G = 60;
const r2 = (v: number) => Math.round(v * 100) / 100;
const sx = (x: number) => r2(((x - X0) / (X1 - X0)) * S);
const sy = (y: number) => r2(S - ((y - Y0) / (Y1 - Y0)) * S);
const KS = Array.from({ length: 26 }, (_, i) => 2 * i + 1); // 1, 3, ..., 51
const METRICS: [number, string][] = [[1, 'Manhattan'], [2, 'Euclidean'], [Infinity, 'Chebyshev']];
const W = 330, H = 200, PAD = { l: 34, r: 10, t: 10, b: 26 };

function ballPoints(c: Vec, r: number, p: number) {
  const out: string[] = [];
  for (let i = 0; i < 120; i++) {
    const t = (i / 120) * 2 * Math.PI, u = [Math.cos(t), Math.sin(t)];
    const n = minkowski([0, 0], u, p);
    out.push(`${sx(c[0] + (u[0] / n) * r)},${sy(c[1] + (u[1] / n) * r)}`);
  }
  return out.join(' ');
}

export default function KnnExplorer() {
  const [k, setK] = useState(7);
  const [p, setP] = useState(2);
  const [weighted, setWeighted] = useState(false);
  const [showTest, setShowTest] = useState(true);
  const [query, setQuery] = useState<Vec>([0.1, 0.6]);
  const opts = { p, weighted };

  const cells = useMemo(() => {
    const out: { x: number; y: number; c: number }[] = [];
    for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
      const q = [X0 + ((i + 0.5) / G) * (X1 - X0), Y0 + ((j + 0.5) / G) * (Y1 - Y0)];
      out.push({ x: i, y: j, c: classify(P.train, P.trainY, q, k, 3, opts).label });
    }
    return out;
  }, [k, p, weighted]);
  const curve = useMemo(() => KS.map((kk) => ({
    train: accuracy(P.trainY, P.train.map((q) => classify(P.train, P.trainY, q, kk, 3, opts).label)),
    test: accuracy(P.testY, P.test.map((q) => classify(P.train, P.trainY, q, kk, 3, opts).label)),
  })), [p, weighted]);
  const here = classify(P.train, P.trainY, query, k, 3, opts);
  const near = new Set(here.near.map(([, i]) => i));
  const reach = here.near[here.near.length - 1][0];
  const ki = KS.indexOf(k);
  const cur = ki >= 0 ? curve[ki] : null;

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - box.left) / box.width, fy = (e.clientY - box.top) / box.height;
    setQuery([X0 + fx * (X1 - X0), Y0 + (1 - fy) * (Y1 - Y0)]);
  };
  const cx = (i: number) => r2(PAD.l + (i / (KS.length - 1)) * (W - PAD.l - PAD.r));
  const cy = (a: number) => r2(PAD.t + (1 - (a - 0.6) / 0.4) * (H - PAD.t - PAD.b));
  const raw = (z: number, j: number) => z * P.scaler.sd[j] + P.scaler.mean[j];

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">k = <b>{k}</b><input type="range" min={1} max={51} value={k} onChange={(e) => setK(Number(e.target.value))} aria-label="k" /></label>
        <div className="segmented" role="radiogroup" aria-label="Distance">
          {METRICS.map(([v, label]) => <button key={label} type="button" role="radio" aria-checked={v === p} onClick={() => setP(v)}>{label}</button>)}
        </div>
        <label className="param"><input type="checkbox" checked={weighted} onChange={(e) => setWeighted(e.target.checked)} /> weight votes by 1/distance</label>
        <label className="param"><input type="checkbox" checked={showTest} onChange={(e) => setShowTest(e.target.checked)} /> show the 36 test bottles</label>
      </div>
      <div className="knn-body">
        <svg className="plane clickable" viewBox={`0 0 ${S} ${S}`} onPointerDown={pick} role="img" aria-label={`Decision regions for k = ${k}; the clicked point is ${CLASSES[here.label]}`}>
          <g shapeRendering="crispEdges">
            {cells.map((c) => <rect key={`${c.x}-${c.y}`} x={r2((c.x * S) / G)} y={r2(S - ((c.y + 1) * S) / G)} width={r2(S / G)} height={r2(S / G)} className={`cell k${c.c}`} />)}
          </g>
          {here.near.map(([, i]) => <line key={`l${i}`} x1={sx(query[0])} y1={sy(query[1])} x2={sx(P.train[i][0])} y2={sy(P.train[i][1])} className="link" />)}
          <polygon points={ballPoints(query, reach, p)} className="ball" />
          {P.train.map((v, i) => <circle key={i} cx={sx(v[0])} cy={sy(v[1])} r={near.has(i) ? 5.5 : 3.6} className={`pt k${P.trainY[i]}${near.has(i) ? ' chosen' : ''}`} />)}
          {showTest && P.test.map((v, i) => <rect key={`t${i}`} x={sx(v[0]) - 3.6} y={sy(v[1]) - 3.6} width={7.2} height={7.2} transform={`rotate(45 ${sx(v[0])} ${sy(v[1])})`} className={`pt test k${P.testY[i]}`} />)}
          <circle cx={sx(query[0])} cy={sy(query[1])} r={6} className="query" />
          <text x={S - 6} y={S - 6} textAnchor="end" className="axis-name">flavanoids →</text>
          <text x={6} y={14} className="axis-name">↑ colour intensity</text>
        </svg>
        <div>
          <p className="now">
            The point at flavanoids {raw(query[0], 0).toFixed(2)}, colour {raw(query[1], 1).toFixed(2)}: its {k} nearest bottles vote
            {weighted ? ' (weighted by 1/distance)' : ''} for <b>{CLASSES[here.label]}</b>.
          </p>
          <ul className="vote-bars">
            {here.votes.map((v, c) => (
              <li key={c} className={`k${c}${c === here.label ? ' win' : ''}`}>
                <span>{CLASSES[c]}</span><span className="vb"><span style={{ width: `${v * 100}%` }} /></span><span className="vv">{(v * 100).toFixed(0)}%</span>
              </li>
            ))}
          </ul>
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Training and test accuracy against k">
            {[0.6, 0.8, 1].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={cy(v)} y2={cy(v)} /><text x={PAD.l - 5} y={cy(v)}>{v}</text></g>)}
            <polyline points={curve.map((c, i) => `${cx(i)},${cy(c.train)}`).join(' ')} className="acc-line train" />
            <polyline points={curve.map((c, i) => `${cx(i)},${cy(c.test)}`).join(' ')} className="acc-line test" />
            {ki >= 0 && <line x1={cx(ki)} x2={cx(ki)} y1={PAD.t} y2={H - PAD.b} className="ec-cursor" />}
            <text className="axis-label" x={PAD.l} y={H - 7}>k = 1</text>
            <text className="axis-label" x={W - PAD.r} y={H - 7} textAnchor="end">51</text>
          </svg>
          <ul className="legend">
            <li><span className="swatch line train-l" />training bottles</li>
            <li><span className="swatch line test-l" />the 36 test bottles</li>
          </ul>
          <p className="stats">
            {cur ? <><span>k = {k}: train <b>{cur.train.toFixed(3)}</b></span><span>test <b>{cur.test.toFixed(3)}</b></span></> : <span>(the curve uses odd k; k = {k} is even, so ties are possible)</span>}
          </p>
        </div>
      </div>
      <ul className="legend">
        {CLASSES.map((c, i) => <li key={c} className={`k${i}`}><span className="swatch dot" />{c}</li>)}
        <li className="k0"><span className="swatch diamond" />a test bottle (not used for voting)</li>
        <li>dashed: the {METRICS.find(([v]) => v === p)![1]} ball through the farthest of the {k}</li>
      </ul>
    </div>
  );
}
