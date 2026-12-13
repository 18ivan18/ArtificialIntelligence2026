import { useState } from 'react';
import { majorityCorrect } from '../lib/cart';

/* K independent classifiers, each right with probability p, vote; how often is the majority right?
   With p above 1/2 it climbs towards 1 as K grows, and with p below 1/2 it falls towards 0. */

const KS = Array.from({ length: 16 }, (_, i) => 2 * i + 1); // 1, 3, ..., 31
const W = 560, H = 200, PAD = { l: 38, r: 12, t: 12, b: 28 };

export default function MajorityVote() {
  const [p, setP] = useState(0.75);
  const [K, setK] = useState(5);
  const slot = (W - PAD.l - PAD.r) / KS.length;
  const y = (v: number) => PAD.t + (H - PAD.t - PAD.b) * (1 - v);

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">each voter right with p = <b>{p.toFixed(2)}</b><input type="range" min={0.3} max={0.95} step={0.01} value={p} onChange={(e) => setP(Number(e.target.value))} /></label>
        <label className="param">K = <b>{K}</b><input type="range" min={0} max={KS.length - 1} value={KS.indexOf(K)} onChange={(e) => setK(KS[Number(e.target.value)])} /></label>
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Probability that the majority of K voters is right, for p = ${p.toFixed(2)}`}>
        {[0, 0.5, 1].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 6} y={y(v)}>{v}</text></g>)}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(p)} y2={y(p)} className="mv-single" />
        <text x={W - PAD.r} y={y(p) - 5} className="axis-label end">one voter: {p.toFixed(2)}</text>
        {KS.map((k, i) => {
          const v = majorityCorrect(k, p);
          return (
            <g key={k} onClick={() => setK(k)} className={`mv-bar${k === K ? ' on' : ''}`}>
              <rect x={PAD.l + i * slot + 3} y={y(v)} width={slot - 6} height={y(0) - y(v)} rx={3} />
              <text x={PAD.l + i * slot + slot / 2} y={H - 10} className="mv-k">{k}</text>
            </g>
          );
        })}
      </svg>
      <p className="stats">
        <span>K = {K}: the majority is right with probability <b>{majorityCorrect(K, p).toFixed(4)}</b></span>
        <span>{p > 0.5 ? 'better than one voter' : p < 0.5 ? 'worse than one voter: voting amplifies the error' : 'a coin flip, whatever K is'}</span>
      </p>
      <p className="muted small-text">This assumes the voters' mistakes are independent. Trees trained on the same data share mistakes, so the real gain is smaller; bagging and random forests are ways of making them disagree more.</p>
    </div>
  );
}
