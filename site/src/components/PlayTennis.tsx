import { useState } from 'react';
import { categoricalScore, fitCategorical, posterior } from '../lib/nb';
import { ATTRIBUTES, CLASSES, LECTURE_DAY, NO, N_VALUES, X, Y, YES } from '../data/playTennis';

/* The lecture's PlayTennis example, by hand. Pick a new day; every factor of
   Pr[v]·Πᵢ Pr[aᵢ | v] is shown as the fraction it is counted from, and the matching cells of the
   training table light up, so each number can be checked by counting. Smoothing is the lecture's
   m-estimate (n_c + m·p) / (n + m) with p = 1/K; m = K is Laplace. "?" leaves an attribute out. */

type M = 0 | 1 | 'K' | 5 | 14;
const MS: M[] = [0, 1, 'K', 5, 14];
const mOf = (m: M) => (K: number) => (m === 'K' ? K : m);
const PRESETS: { label: string; day: number[] }[] = [
  { label: 'the lecture’s day', day: LECTURE_DAY },
  { label: '⟨Overcast, Hot, High, Strong⟩', day: [1, 0, 0, 1] },
  { label: '⟨Rain, Mild, Normal, Weak⟩', day: [2, 1, 1, 0] },
];
const trim = (v: number) => String(Number(v.toFixed(3)));

function estimate(nc: number, n: number, K: number, m: number) {
  if (m === 0) return `${nc}/${n}`;
  if (m === K) return `(${nc}+1)/(${n}+${K})`;
  return `(${nc}+${trim(m / K)})/(${n}+${m})`;
}

export default function PlayTennis() {
  const [day, setDay] = useState<number[]>(LECTURE_DAY);
  const [m, setM] = useState<M>(0);
  const model = fitCategorical(X, Y, 2, N_VALUES, mOf(m));
  const scores = categoricalScore(model, day);
  const products = scores.map(Math.exp);
  const post = posterior(scores);
  const winner = scores[YES] >= scores[NO] ? YES : NO;
  const loser = 1 - winner;
  // vetoes[c]: the attribute whose zero count makes class c impossible, or -1
  const vetoes = [NO, YES].map((c) => day.findIndex((v, i) => v >= 0 && model.count[c][i][v] === 0 && m === 0));
  const set = (i: number, v: number) => setDay((d) => d.map((x, j) => (j === i ? v : x)));

  return (
    <div className="playground">
      <div className="pg-options nb-day-pick">
        {ATTRIBUTES.map((a, i) => (
          <div key={a.name} className="segmented" role="radiogroup" aria-label={a.name}>
            {a.values.map((v, vi) => (
              <button key={v} type="button" role="radio" aria-checked={day[i] === vi} onClick={() => set(i, vi)}>{v}</button>
            ))}
            <button type="button" role="radio" aria-checked={day[i] < 0} onClick={() => set(i, -1)} title="missing: left out of the product">?</button>
          </div>
        ))}
      </div>
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="m-estimate">
          {MS.map((v) => (
            <button key={v} type="button" role="radio" aria-checked={m === v} onClick={() => setM(v)}>
              {v === 'K' ? 'm = K (Laplace)' : `m = ${v}`}
            </button>
          ))}
        </div>
        {PRESETS.map((p) => <button key={p.label} type="button" className="btn ghost small" onClick={() => setDay(p.day)}>{p.label}</button>)}
      </div>

      <div className="knn-body">
        <div className="nb-table-wrap">
          <table className="frontier metric-table nb-terms nb-days">
            <thead>
              <tr><th>day</th>{ATTRIBUTES.map((a) => <th key={a.name}>{a.name}</th>)}<th>play</th></tr>
            </thead>
            <tbody>
              {X.map((row, d) => (
                <tr key={d} className={Y[d] === YES ? 'yes' : 'no'}>
                  <td>D{d + 1}</td>
                  {row.map((v, i) => <td key={i} className={day[i] === v ? 'match' : ''}>{ATTRIBUTES[i].values[v]}</td>)}
                  <td className="cls">{CLASSES[Y[d]]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <table className="frontier metric-table nb-terms">
            <thead>
              <tr><th>factor</th><th colSpan={2} className="yes nb-group">play = yes</th><th colSpan={2} className="no nb-group">play = no</th></tr>
            </thead>
            <tbody>
              <tr className="nb-prior">
                <td>Pr[v]</td>
                <td>{model.classDocs[YES]}/14</td><td>{(model.classDocs[YES] / 14).toFixed(3)}</td>
                <td>{model.classDocs[NO]}/14</td><td>{(model.classDocs[NO] / 14).toFixed(3)}</td>
              </tr>
              {ATTRIBUTES.map((a, i) => {
                const v = day[i];
                if (v < 0) return <tr key={a.name} className="absent"><td>{a.name} = ?</td><td colSpan={4}>left out of the product</td></tr>;
                return (
                  <tr key={a.name}>
                    <td>{a.name} = {a.values[v]}</td>
                    {[YES, NO].map((c) => {
                      const p = Math.exp(model.logLik[c][i][v]);
                      return [
                        <td key={`f${c}`}>{estimate(model.count[c][i][v], model.classDocs[c], N_VALUES[i], mOf(m)(N_VALUES[i]))}</td>,
                        <td key={`v${c}`} className={p === 0 ? 'veto' : ''}>{p.toFixed(3)}</td>,
                      ];
                    })}
                  </tr>
                );
              })}
              <tr className="nb-total">
                <td>product</td>
                <td /><td>{products[YES].toFixed(4)}</td>
                <td /><td>{products[NO].toFixed(4)}</td>
              </tr>
            </tbody>
          </table>
          <ul className="vote-bars">
            {[YES, NO].map((c) => (
              <li key={c} className={`${c === YES ? 'k1' : 'k0'}${c === winner ? ' win' : ''}`}>
                <span>{CLASSES[c]}</span>
                <span className="vb"><span style={{ width: `${100 * post[c]}%` }} /></span>
                <span className="vv">{post[c].toFixed(3)}</span>
              </li>
            ))}
          </ul>
          <p className="now">
            v<sub>NB</sub> = <b>{CLASSES[winner]}</b>: Pr[{CLASSES[winner]} | day] = {products[winner].toFixed(4)} / ({products[YES].toFixed(4)} + {products[NO].toFixed(4)}) = {post[winner].toFixed(3)}.
            {vetoes[loser] >= 0 && <> But only because {ATTRIBUTES[vetoes[loser]].name} = {ATTRIBUTES[vetoes[loser]].values[day[vetoes[loser]]]} never
              occurred on a “{CLASSES[loser]}” day: one zero makes “{CLASSES[loser]}” impossible, whatever the other attributes say. Try m = K.</>}
          </p>
        </div>
      </div>
    </div>
  );
}
