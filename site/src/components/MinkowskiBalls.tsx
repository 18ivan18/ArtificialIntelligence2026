import { useState } from 'react';
import { minkowski } from '../lib/knn';

/* Which point is "nearest" depends on p. Three candidates around a query: A wins under Euclidean
   distance, B under Manhattan, C under p = 1.5. The shape drawn is the Minkowski ball through the
   winner: every point on it is exactly as far from the query. */

const PS = [1, 1.25, 1.5, 2, 3, 4, Infinity];
const POINTS: [string, number, number][] = [['A', 0.9, 0.9], ['B', 1.4, 0], ['C', 0.2, 1.3], ['D', -1.1, 1.2], ['E', -0.6, -1.5]];
const S = 300, R = 2.1; // the plot shows [-R, R] on both axes
const sx = (x: number) => Math.round((S / 2 + (x / R) * (S / 2)) * 100) / 100;
const sy = (y: number) => Math.round((S / 2 - (y / R) * (S / 2)) * 100) / 100;
const name = (p: number) => (p === 1 ? 'Manhattan' : p === 2 ? 'Euclidean' : p === Infinity ? 'Chebyshev' : `p = ${p}`);

function ball(p: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 360; i++) {
    const t = (i / 360) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    const norm = minkowski([0, 0], [c, s], p);
    pts.push(`${sx((c / norm) * r)},${sy((s / norm) * r)}`);
  }
  return pts.join(' ');
}

export default function MinkowskiBalls() {
  const [pi, setPi] = useState(3);
  const p = PS[pi];
  const ranked = POINTS.map(([n, x, y]) => ({ n, x, y, d: minkowski([0, 0], [x, y], p) })).sort((a, b) => a.d - b.d);
  const win = ranked[0];

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">p = <b>{p === Infinity ? '∞' : p}</b> ({name(p)})
          <input type="range" min={0} max={PS.length - 1} value={pi} onChange={(e) => setPi(Number(e.target.value))} aria-label="Minkowski p" />
        </label>
      </div>
      <div className="knn-body">
        <svg className="plane" viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`Under ${name(p)} distance the nearest point is ${win.n}`}>
          <line x1={0} x2={S} y1={sy(0)} y2={sy(0)} className="kd-box" />
          <line y1={0} y2={S} x1={sx(0)} x2={sx(0)} className="kd-box" />
          <polygon points={ball(p, win.d)} className="ball-shape" />
          {POINTS.map(([n, x, y]) => (
            <g key={n}>
              <circle cx={sx(x)} cy={sy(y)} r={6} className={`mk-pt${n === win.n ? ' nearest' : ''}`} />
              <text x={sx(x) + 9} y={sy(y) - 7} className="kd-label">{n}</text>
            </g>
          ))}
          <circle cx={sx(0)} cy={sy(0)} r={5} className="plane query" />
        </svg>
        <div>
          <table className="frontier metric-table">
            <thead><tr><th>point</th><th>distance to the query</th></tr></thead>
            <tbody>
              {ranked.map((r, i) => <tr key={r.n} className={i === 0 ? 'current' : ''}><td>{r.n} ({r.x}, {r.y})</td><td>{r.d.toFixed(3)}</td></tr>)}
            </tbody>
          </table>
          <p className="muted small-text">
            The shaded shape is every point exactly as far from the query as {win.n}: a diamond for p = 1, a circle for p = 2, a square
            for p = ∞. Slide p and watch the nearest neighbour change: A at p = 2, B at p = 1, C at p = 1.5. Same data, same query, a
            different answer, which is why the metric is a modelling decision and not a detail.
          </p>
        </div>
      </div>
    </div>
  );
}
