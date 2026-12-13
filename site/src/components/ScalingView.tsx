import { useMemo, useState } from 'react';
import { accuracy, classify, nearest } from '../lib/knn';
import { CLASSES, pair } from '../data/wineData';

/* The same test bottle and its nine nearest training bottles, chosen by raw distance and by
   distance after standardising. Proline is measured in the hundreds and flavanoids in single units,
   so on the raw numbers "nearest" means "closest in proline" and flavanoids are ignored. */

const P = pair('flavanoids', 'proline');
const K = 9;
const S = 290, PAD = 26;
const r2 = (v: number) => Math.round(v * 100) / 100;
const fx = P.trainRaw.concat(P.testRaw).map((v) => v[0]), fy = P.trainRaw.concat(P.testRaw).map((v) => v[1]);
const X0 = Math.min(...fx) - 0.2, X1 = Math.max(...fx) + 0.2, Y0 = Math.min(...fy) - 60, Y1 = Math.max(...fy) + 60;
const sx = (x: number) => r2(PAD + ((x - X0) / (X1 - X0)) * (S - PAD - 8));
const sy = (y: number) => r2(8 + (1 - (y - Y0) / (Y1 - Y0)) * (S - PAD - 8));

export default function ScalingView() {
  const [t, setT] = useState(4);
  const accuracies = useMemo(() => ({
    raw: accuracy(P.testY, P.testRaw.map((q) => classify(P.trainRaw, P.trainY, q, K, 3).label)),
    standardised: accuracy(P.testY, P.test.map((q) => classify(P.train, P.trainY, q, K, 3).label)),
  }), []);
  const views = [
    { key: 'raw', title: 'raw units', near: nearest(P.trainRaw, P.testRaw[t], K), vote: classify(P.trainRaw, P.trainY, P.testRaw[t], K, 3) },
    { key: 'standardised', title: 'standardised', near: nearest(P.train, P.test[t], K), vote: classify(P.train, P.trainY, P.test[t], K, 3) },
  ] as const;
  // share of the squared distance (to all training bottles) that comes from proline
  const share = (rows: number[][], q: number[]) => {
    let a = 0, b = 0;
    for (const r of rows) { a += (r[0] - q[0]) ** 2; b += (r[1] - q[1]) ** 2; }
    return b / (a + b);
  };

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">test bottle <b>{t + 1}</b> of {P.testRaw.length}
          <input type="range" min={0} max={P.testRaw.length - 1} value={t} onChange={(e) => setT(Number(e.target.value))} aria-label="Test bottle" />
        </label>
        <span className="muted small-inline">truly {CLASSES[P.testY[t]]}: flavanoids {P.testRaw[t][0].toFixed(2)}, proline {P.testRaw[t][1].toFixed(0)}</span>
      </div>
      <div className="knn-body even">
        {views.map((v) => {
          const chosen = new Set(v.near.map(([, i]) => i));
          const q = P.testRaw[t];
          return (
            <div key={v.key}>
              <h4 className="small-heading">nearest by {v.title} distance</h4>
              <svg className="plane" viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`Nine nearest by ${v.title} distance; they vote ${CLASSES[v.vote.label]}`}>
                {P.trainRaw.map((r, i) => <circle key={i} cx={sx(r[0])} cy={sy(r[1])} r={chosen.has(i) ? 5 : 3} className={`pt k${P.trainY[i]}${chosen.has(i) ? ' chosen' : ' dim'}`} />)}
                <circle cx={sx(q[0])} cy={sy(q[1])} r={6} className="query" />
                <text x={S - 8} y={S - 8} textAnchor="end" className="axis-name">flavanoids →</text>
                <text x={PAD + 4} y={18} className="axis-name">↑ proline</text>
              </svg>
              <p className="stats">
                <span>vote: <b>{CLASSES[v.vote.label]}</b> {v.vote.label === P.testY[t] ? '✓' : '✗'}</span>
                <span>proline's share of the distance: <b>{(share(v.key === 'raw' ? P.trainRaw : P.train, v.key === 'raw' ? q : P.test[t]) * 100).toFixed(1)}%</b></span>
              </p>
            </div>
          );
        })}
      </div>
      <p className="stats">
        <span>all 36 test bottles, k = {K}: raw <b>{accuracies.raw.toFixed(3)}</b></span>
        <span>standardised <b>{accuracies.standardised.toFixed(3)}</b></span>
      </p>
      <p className="muted small-text">
        Both plots draw the same points with the axes stretched to fit, so the raw "nearest" bottles look oddly chosen: they form a
        horizontal band, the bottles with the closest proline, wherever their flavanoids are. Standardising (subtracting each
        feature's training mean and dividing by its training standard deviation) gives both measurements an equal say.
      </p>
    </div>
  );
}
