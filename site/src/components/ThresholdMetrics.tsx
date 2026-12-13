import { useState } from 'react';
import { confusion } from '../lib/knn';
import ref from '../lib/__fixtures__/knn.json';

/* The notebook's imbalanced example: 57 test bottles, 5 of them positive. kNN (k = 5, standardised)
   gives each bottle a vote share; flag it positive when at least m of its 5 neighbours are.
   m = 3 is the ordinary majority vote; m = 6 never flags anything, the "always no" model. */

const TRUTH = ref.rare.truth as number[];
const VOTES = (ref.rare.votes as number[]).map((v) => Math.round(v * 5)); // positive neighbours, 0..5
const BETAS = [0.5, 1, 2];

export default function ThresholdMetrics() {
  const [m, setM] = useState(3);
  const [bi, setBi] = useState(1);
  const beta = BETAS[bi];
  const predicted = VOTES.map((v) => (v >= m ? 1 : 0));
  const c = confusion(TRUTH, predicted);
  const rows = [1, 2, 3, 4, 5, 6].map((mm) => ({ m: mm, c: confusion(TRUTH, VOTES.map((v) => (v >= mm ? 1 : 0))) }));
  const rule = m === 6 ? 'never: the "always no" model' : m === 3 ? 'at least 3 of 5: the ordinary majority vote' : `at least ${m} of 5 neighbours positive`;

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">flag positive when <b>{rule}</b>
          <input type="range" min={1} max={6} value={m} onChange={(e) => setM(Number(e.target.value))} aria-label="Positive neighbours needed" />
        </label>
        <div className="segmented" role="radiogroup" aria-label="beta">
          {BETAS.map((b, i) => <button key={b} type="button" role="radio" aria-checked={i === bi} onClick={() => setBi(i)}>β = {b}</button>)}
        </div>
      </div>
      <div className="knn-body">
        <div>
          <table className="cm">
            <thead><tr><th /><th>flagged positive</th><th>flagged negative</th></tr></thead>
            <tbody>
              <tr><th>positive ({c.tp + c.fn})</th><td className="hit">TP {c.tp}</td><td className="miss">FN {c.fn}</td></tr>
              <tr><th>negative ({c.fp + c.tn})</th><td className="miss">FP {c.fp}</td><td className="hit">TN {c.tn}</td></tr>
            </tbody>
          </table>
          <p className="stats">
            <span>accuracy <b>{c.accuracy.toFixed(3)}</b></span>
            <span>precision <b>{c.tp + c.fp ? c.precision.toFixed(3) : '—'}</b></span>
            <span>recall <b>{c.recall.toFixed(3)}</b></span>
            <span>F1 <b>{c.f1.toFixed(3)}</b></span>
            <span>F<sub>{beta}</sub> <b>{c.fBeta(beta).toFixed(3)}</b></span>
          </p>
          <p className="muted small-text">
            {m === 6
              ? `Never flagging anything scores ${c.accuracy.toFixed(3)} accuracy on these 57 bottles, because only 5 are positive. It has found none of them.`
              : `Precision: of the ${c.tp + c.fp} flagged, ${c.tp} were positive. Recall: of the ${c.tp + c.fn} positives, ${c.tp} were found.`}
            {' '}β &gt; 1 weighs recall more (a screening test), β &lt; 1 precision (a spam filter).
          </p>
        </div>
        <table className="frontier metric-table">
          <thead><tr><th>needs</th><th>accuracy</th><th>precision</th><th>recall</th><th>F1</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.m} className={r.m === m ? 'current' : ''}>
                <td>{r.m === 6 ? 'never' : `${r.m} of 5`}</td>
                <td>{r.c.accuracy.toFixed(3)}</td><td>{r.c.tp + r.c.fp ? r.c.precision.toFixed(3) : '—'}</td><td>{r.c.recall.toFixed(3)}</td><td>{r.c.f1.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
