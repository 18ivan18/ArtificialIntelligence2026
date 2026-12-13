import { useState } from 'react';
import ref from '../lib/__fixtures__/knn.json';

/* How far away "near" is. N points spread uniformly in the n-dimensional unit cube: the smallest
   cube holding a point's k nearest neighbours has side (k / N)^(1/n). Beside it, the notebook's
   experiment: the thirteen wine measurements buried under columns of pure noise. */

const W = 320, H = 190, PAD = { l: 36, r: 10, t: 10, b: 28 };
const r2 = (v: number) => Math.round(v * 100) / 100;
const EXPONENTS = [3, 4, 5, 6, 7, 8, 9];

export default function CurseCube() {
  const [n, setN] = useState(10);
  const [e, setE] = useState(3); // N = 10^6
  const [k, setK] = useState(10);
  const N = 10 ** EXPONENTS[e];
  const side = (dims: number) => Math.min(1, (k / N) ** (1 / dims));
  const l = side(n);
  const x = (d: number) => r2(PAD.l + ((d - 1) / 199) * (W - PAD.l - PAD.r));
  const y = (v: number) => r2(PAD.t + (1 - v) * (H - PAD.t - PAD.b));
  const nx = (i: number) => r2(PAD.l + (i / (ref.noise.length - 1)) * (W - PAD.l - PAD.r));

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">dimensions n = <b>{n}</b><input type="range" min={1} max={200} value={n} onChange={(ev) => setN(Number(ev.target.value))} aria-label="Dimensions" /></label>
        <label className="param">points N = <b>10<sup>{EXPONENTS[e]}</sup></b><input type="range" min={0} max={EXPONENTS.length - 1} value={e} onChange={(ev) => setE(Number(ev.target.value))} aria-label="Number of points" /></label>
        <label className="param">k = <b>{k}</b><input type="range" min={1} max={100} value={k} onChange={(ev) => setK(Number(ev.target.value))} aria-label="k" /></label>
      </div>
      <div className="knn-body">
        <div>
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Side of the neighbourhood: ${l.toFixed(3)} in ${n} dimensions`}>
            {[0, 0.5, 1].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 5} y={y(v)}>{v}</text></g>)}
            <polyline points={Array.from({ length: 200 }, (_, i) => `${x(i + 1)},${y(side(i + 1))}`).join(' ')} className="acc-line train" />
            <circle cx={x(n)} cy={y(l)} r={5} className="acc-best" />
            <text className="axis-label" x={PAD.l} y={H - 8}>1 dimension</text>
            <text className="axis-label" x={W - PAD.r} y={H - 8} textAnchor="end">200</text>
          </svg>
          <p className="stats">
            <span>side of the neighbourhood <b>{l.toFixed(3)}</b></span>
            <span>within 1% of the surface <b>{((1 - 0.99 ** n) * 100).toFixed(0)}%</b> of the cube</span>
          </p>
          <p className="muted small-text">
            The {k} nearest of {N.toLocaleString('en')} points fill a cube spanning {(l * 100).toFixed(1)}% of every feature's range.
            {l > 0.5 ? ' Neighbours that far apart are not local in any useful sense.' : ''}
          </p>
        </div>
        <div>
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Test accuracy as noise features are added">
            {[0, 0.5, 1].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 5} y={y(v)}>{v}</text></g>)}
            <line x1={PAD.l} x2={W - PAD.r} y1={y(1 / 3)} y2={y(1 / 3)} className="ec-cursor" />
            <polyline points={ref.noise.map((r, i) => `${nx(i)},${y(r.test)}`).join(' ')} className="acc-line test" />
            {ref.noise.map((r, i) => (
              <g key={r.extra}>
                <circle cx={nx(i)} cy={y(r.test)} r={3.5} className="acc-best" />
                <text x={nx(i)} y={H - 8} textAnchor="middle" className="axis-label">{r.extra}</text>
              </g>
            ))}
          </svg>
          <p className="muted small-text">
            Test accuracy of kNN (k = 5, standardised) on wine with that many columns of random noise added; dashed: guessing.
            From {ref.noise[0].test.toFixed(3)} with none to {ref.noise[ref.noise.length - 1].test.toFixed(3)} with 500.
          </p>
        </div>
      </div>
    </div>
  );
}
