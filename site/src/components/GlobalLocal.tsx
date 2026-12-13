import { useMemo, useState } from 'react';
import { fitLine, knnRegress, rng } from '../lib/knn';

/* Eager and global against lazy and local. The same 40 noisy points: linear regression keeps two
   numbers and draws one line through all of them; kNN regression keeps every point and answers
   each query with the mean of the K nearest. Hover (or tap) to see which K points an answer used. */

const W = 540, H = 270, PAD = { l: 34, r: 12, t: 12, b: 28 };
const r2 = (v: number) => Math.round(v * 100) / 100;
const random = rng(7);
const XS = Array.from({ length: 40 }, () => random() * 10).sort((a, b) => a - b);
const YS = XS.map((x) => Math.sin(x * 0.8) * 1.5 + 0.15 * x + (random() - 0.5) * 0.9);
const LINE = fitLine(XS, YS);
const yMin = Math.min(...YS) - 0.4, yMax = Math.max(...YS) + 0.4;
const sx = (x: number) => r2(PAD.l + (x / 10) * (W - PAD.l - PAD.r));
const sy = (y: number) => r2(PAD.t + (1 - (y - yMin) / (yMax - yMin)) * (H - PAD.t - PAD.b));
const mse = (pred: (x: number) => number) => XS.reduce((s, x, i) => s + (pred(x) - YS[i]) ** 2, 0) / XS.length;

export default function GlobalLocal() {
  const [k, setK] = useState(5);
  const [cursor, setCursor] = useState(6.2);
  const curve = useMemo(() => Array.from({ length: 301 }, (_, i) => { const x = (i / 300) * 10; return `${sx(x)},${sy(knnRegress(XS, YS, x, k).value)}`; }).join(' '), [k]);
  const here = knnRegress(XS, YS, cursor, k);
  const near = new Set(here.near.map(([, i]) => i));
  const line = (x: number) => LINE.w0 + LINE.w1 * x;
  const knnMse = useMemo(() => mse((x) => knnRegress(XS, YS, x, k).value), [k]);

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (((e.clientX - box.left) / box.width) * W - PAD.l) / (W - PAD.l - PAD.r) * 10;
    setCursor(Math.min(10, Math.max(0, x)));
  };

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">K = <b>{k}</b><input type="range" min={1} max={40} value={k} onChange={(e) => setK(Number(e.target.value))} aria-label="Number of neighbours K" /></label>
      </div>
      <svg className="plane clickable" viewBox={`0 0 ${W} ${H}`} onPointerMove={move} onPointerDown={move} role="img" aria-label={`Linear regression and kNN regression with K = ${k}`}>
        <line x1={sx(cursor)} x2={sx(cursor)} y1={PAD.t} y2={H - PAD.b} className="reg-cursor" />
        <line x1={sx(0)} y1={sy(line(0))} x2={sx(10)} y2={sy(line(10))} className="reg-line" />
        <polyline points={curve} className="reg-knn" />
        {XS.map((x, i) => <circle key={i} cx={sx(x)} cy={sy(YS[i])} r={near.has(i) ? 5 : 3.5} className={`reg-pt${near.has(i) ? ' near' : ''}`} />)}
        <text className="axis-name" x={PAD.l} y={H - 8}>x</text>
      </svg>
      <ul className="legend">
        <li><span className="swatch line lin-l" />linear regression: one line, fitted to all 40 points (global)</li>
        <li><span className="swatch line knn-l" />kNN regression: the mean of the {k} nearest (local)</li>
      </ul>
      <p className="stats">
        <span>at x = <b>{cursor.toFixed(2)}</b>: line <b>{line(cursor).toFixed(2)}</b>, kNN <b>{here.value.toFixed(2)}</b> (mean of the {k} highlighted)</span>
      </p>
      <p className="stats">
        <span>training MSE: line <b>{mse(line).toFixed(3)}</b>, kNN <b>{knnMse.toFixed(3)}</b></span>
        <span>stored after training: line <b>2 numbers</b>, kNN <b>all 40 points</b></span>
      </p>
      <p className="muted small-text">
        {k === 1 ? 'K = 1 copies the nearest point: zero training error, and every wiggle of the noise reproduced.' : k >= 30 ? `With K = ${k} each answer averages most of the data, and the curve flattens towards the overall mean.` : 'Move along the plot: the line answers every x the same way, from its two weights; kNN looks up the K nearest points each time.'}
      </p>
    </div>
  );
}
