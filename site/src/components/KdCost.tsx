import ref from '../lib/__fixtures__/knn.json';

/* What a kd-tree query costs, measured by the notebook's KDTree (k = 10): against the number of
   points in two dimensions, and against the number of features with 20,000 points. Static. */

const W = 300, H = 200, PAD = { l: 40, r: 10, t: 12, b: 32 };
const r2 = (v: number) => Math.round(v * 100) / 100;

export function KdCost() {
  const cost = ref.kdCost, share = ref.kdShare;
  const lx = (n: number) => r2(PAD.l + ((Math.log10(n) - 3) / 2) * (W - PAD.l - PAD.r));
  const ly = (v: number) => r2(PAD.t + (1 - v / 60) * (H - PAD.t - PAD.b));
  const dx = (d: number) => r2(PAD.l + ((d - 2) / 18) * (W - PAD.l - PAD.r));
  const dy = (v: number) => r2(PAD.t + (1 - v) * (H - PAD.t - PAD.b));
  return (
    <div className="knn-body">
      <figure>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Distances measured per query against the number of points">
          {[0, 20, 40, 60].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={ly(v)} y2={ly(v)} /><text x={PAD.l - 5} y={ly(v)}>{v}</text></g>)}
          <polyline points={cost.map((c) => `${lx(c.n)},${ly(c.measured)}`).join(' ')} className="acc-line train" />
          {cost.map((c) => <circle key={c.n} cx={lx(c.n)} cy={ly(c.measured)} r={3.5} className="acc-best" style={{ fill: 'var(--frontier)' }} />)}
          {[1000, 10000, 100000].map((n) => <text key={n} x={lx(n)} y={H - 16} textAnchor="middle" className="axis-label">{n.toLocaleString('en')}</text>)}
          <text x={(W + PAD.l) / 2} y={H - 3} textAnchor="middle" className="axis-label">points, 2 features</text>
        </svg>
        <figcaption className="muted small-text">distances measured per query: {cost.map((c) => c.measured.toFixed(0)).join(', ')}</figcaption>
      </figure>
      <figure>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Share of points measured against the number of features">
          {[0, 0.5, 1].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={dy(v)} y2={dy(v)} /><text x={PAD.l - 5} y={dy(v)}>{v * 100}%</text></g>)}
          <polyline points={share.map((c) => `${dx(c.d)},${dy(c.share)}`).join(' ')} className="acc-line test" />
          {share.map((c) => <circle key={c.d} cx={dx(c.d)} cy={dy(c.share)} r={3.5} className="acc-best" />)}
          {[2, 5, 10, 15, 20].map((d) => <text key={d} x={dx(d)} y={H - 16} textAnchor="middle" className="axis-label">{d}</text>)}
          <text x={(W + PAD.l) / 2} y={H - 3} textAnchor="middle" className="axis-label">features, 20,000 points</text>
        </svg>
        <figcaption className="muted small-text">share of the points measured: {share.map((c) => `${c.d} → ${(c.share * 100).toFixed(c.share < 0.1 ? 1 : 0)}%`).join(', ')}</figcaption>
      </figure>
    </div>
  );
}
