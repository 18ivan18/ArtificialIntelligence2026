import { useState, type ReactElement } from 'react';
import { nonAttacking, rouletteShares } from '../lib/ga';
import { QueensBoard } from './QueensBoard';

const POPULATION = ['77732721', '74210672', '01003307', '57334701'].map((s) => [...s].map(Number));
const show = (rows: number[]): string => rows.join('');
const clashing = (rows: number[]): number[] => rows.flatMap((r, c) => (rows.some((r2, c2) => c2 !== c && (r2 === r || Math.abs(r2 - r) === Math.abs(c2 - c))) ? [c] : []));

function Genes({ rows, cut, from, hi }: { rows: number[]; cut?: number; from?: ('m' | 'f')[]; hi?: number }): ReactElement {
  return (
    <span className="genes">
      {rows.map((g, i) => (
        <span key={i} className={`gene${from ? ` ${from[i]}` : ''}${i === hi ? ' hi' : ''}${i === cut ? ' cut' : ''}`}>{g}</span>
      ))}
    </span>
  );
}

export default function OneGeneration(): ReactElement {
  const [mother, setMother] = useState(0);
  const [father, setFather] = useState(1);
  const [cut, setCut] = useState(3);
  const [col, setCol] = useState(5);
  const [row, setRow] = useState(1);

  const fitness = POPULATION.map(nonAttacking);
  const shares = rouletteShares(fitness);
  const m = POPULATION[mother], f = POPULATION[father];
  const children = [[...m.slice(0, cut), ...f.slice(cut)], [...f.slice(0, cut), ...m.slice(cut)]];
  const sources: ('m' | 'f')[][] = [m.map((_, i) => (i < cut ? 'm' : 'f')), m.map((_, i) => (i < cut ? 'f' : 'm'))];
  const childFitness = children.map(nonAttacking);
  const mutant = children[0].map((r, c) => (c === col ? row : r));
  const mutantFitness = nonAttacking(mutant);
  const better = Math.max(fitness[mother], fitness[father]), worse = Math.min(fitness[mother], fitness[father]);

  const verdict = (x: number): string => (x > better ? 'beats both parents' : x === better ? 'ties the better parent' : x > worse ? 'between the parents' : x === worse ? 'ties the worse parent' : 'worse than both');

  return (
    <div className="playground">
      <table className="frontier gen-table">
        <thead><tr><th>individual</th><th style={{ textAlign: 'right' }}>fitness</th><th>share of the wheel</th><th>parent</th></tr></thead>
        <tbody>
          {POPULATION.map((p, i) => (
            <tr key={i} className={i === mother || i === father ? 'current' : ''}>
              <td><Genes rows={p} /></td>
              <td style={{ textAlign: 'right' }}>{fitness[i]}</td>
              <td><span className="share-bar"><span style={{ width: `${(shares[i] * 100).toFixed(1)}%` }} /></span> {(shares[i] * 100).toFixed(0)}%</td>
              <td>
                <span className="segmented" role="radiogroup" aria-label={`Role of ${show(p)}`}>
                  <button type="button" role="radio" aria-checked={i === mother} disabled={i === father} onClick={() => setMother(i)}>mother</button>
                  <button type="button" role="radio" aria-checked={i === father} disabled={i === mother} onClick={() => setFather(i)}>father</button>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="pg-options" style={{ marginTop: '0.8rem' }}>
        <label className="param">crossover after gene <b>{cut}</b>
          <input type="range" min={1} max={7} value={cut} onChange={(e) => setCut(Number(e.target.value))} />
        </label>
        <span className="legend"><span className="gene m">m</span> from the mother <span className="gene f">f</span> from the father</span>
      </div>
      <div className="gen-children">
        {children.map((c, i) => (
          <figure key={i}>
            <QueensBoard n={8} rows={c} badQueens={clashing(c)} label={`Child ${i + 1}, ${show(c)}, fitness ${childFitness[i]}`} />
            <figcaption><Genes rows={c} from={sources[i]} /> fitness <b>{childFitness[i]}</b>, {verdict(childFitness[i])}</figcaption>
          </figure>
        ))}
        <figure>
          <QueensBoard n={8} rows={mutant} focusCol={col} badQueens={clashing(mutant)} label={`Child 1 after mutation, ${show(mutant)}, fitness ${mutantFitness}`} />
          <figcaption>
            <span className="pg-options">
              <label className="param">mutate column
                <select value={col} onChange={(e) => setCol(Number(e.target.value))}>{Array.from({ length: 8 }, (_, c) => <option key={c} value={c}>{c}</option>)}</select>
              </label>
              <label className="param">to row
                <select value={row} onChange={(e) => setRow(Number(e.target.value))}>{Array.from({ length: 8 }, (_, r) => <option key={r} value={r}>{r}</option>)}</select>
              </label>
            </span>
            <Genes rows={mutant} hi={col} /> fitness {childFitness[0]} → <b>{mutantFitness}</b>
          </figcaption>
        </figure>
      </div>
      <p className="muted small-text">Red queens are attacked. Fitness is the number of non-attacking pairs, 28 for a solution; the share is fitness over the total, {fitness.reduce((a, b) => a + b, 0)}.</p>
    </div>
  );
}
