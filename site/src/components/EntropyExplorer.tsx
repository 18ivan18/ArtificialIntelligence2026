import { useState } from 'react';
import { binaryEntropy } from '../lib/dtree';

/* How mixed is a set of p positive and n negative examples? Entropy B(q) and Gini impurity 2q(1-q),
   both 0 when pure and highest at an even split. */

const W = 520, H = 210, PAD = { l: 36, r: 14, t: 14, b: 30 };
const x = (q: number) => PAD.l + q * (W - PAD.l - PAD.r);
// Rounded, so the server render and the browser agree to the digit (log2 may differ in the last bits).
const y = (v: number) => Math.round((PAD.t + (H - PAD.t - PAD.b) * (1 - v)) * 100) / 100;
const curve = (f: (q: number) => number) => Array.from({ length: 101 }, (_, i) => `${x(i / 100)},${y(f(i / 100))}`).join(' ');
const ENTROPY = curve(binaryEntropy), GINI = curve((q) => 2 * q * (1 - q));

export default function EntropyExplorer() {
  const [p, setP] = useState(9);
  const [n, setN] = useState(5);
  const q = p + n ? p / (p + n) : 0;
  const h = binaryEntropy(q), g = 2 * q * (1 - q);

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">yes = <b>{p}</b><input type="range" min={0} max={20} value={p} onChange={(e) => setP(Number(e.target.value))} /></label>
        <label className="param">no = <b>{n}</b><input type="range" min={0} max={20} value={n} onChange={(e) => setN(Number(e.target.value))} /></label>
        <span className="muted small-inline">start: the fourteen days, 9 yes and 5 no</span>
      </div>
      <div className="entropy-body">
        <div className="marbles" aria-label={`${p} yes and ${n} no`}>
          {Array.from({ length: p }, (_, i) => <span key={`y${i}`} className="marble yes" />)}
          {Array.from({ length: n }, (_, i) => <span key={`n${i}`} className="marble no" />)}
        </div>
        <svg className="entropy-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Entropy ${h.toFixed(3)} bits and Gini ${g.toFixed(3)} at q = ${q.toFixed(2)}`}>
          {[0, 0.5, 1].map((v) => (
            <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 6} y={y(v)}>{v}</text></g>
          ))}
          <text className="axis-label" x={PAD.l} y={H - 8}>q = 0 (all no)</text>
          <text className="axis-label end" x={W - PAD.r} y={H - 8}>q = 1 (all yes)</text>
          <polyline points={ENTROPY} className="ec-entropy" />
          <polyline points={GINI} className="ec-gini" />
          <line x1={x(q)} x2={x(q)} y1={PAD.t} y2={H - PAD.b} className="ec-cursor" />
          <circle cx={x(q)} cy={y(h)} r={5} className="ec-dot entropy" />
          <circle cx={x(q)} cy={y(g)} r={5} className="ec-dot gini" />
        </svg>
      </div>
      <ul className="legend">
        <li><span className="swatch line entropy" />entropy B(q), in bits</li>
        <li><span className="swatch line gini" />Gini impurity 2q(1 − q), for two classes</li>
      </ul>
      <p className="stats">
        <span>q = p / (p + n) = <b>{q.toFixed(3)}</b></span>
        <span>entropy <b>{h.toFixed(4)}</b> bits</span>
        <span>Gini <b>{g.toFixed(4)}</b></span>
        <span>{p + n === 0 ? 'empty set' : p === 0 || n === 0 ? 'pure: nothing left to learn' : p === n ? 'even split: maximal uncertainty' : 'mixed'}</span>
      </p>
    </div>
  );
}
