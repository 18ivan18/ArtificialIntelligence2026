import type { ReactElement } from 'react';
import { evolve, matches, stringProblem, TARGET, type GaOptions } from '../lib/ga';

const ROWS: [string, Partial<GaOptions>, boolean?][] = [
  ['as tuned', { mutationRate: 0.02, elite: 2 }],
  ['no mutation', { mutationRate: 0, elite: 2 }],
  ['far too much mutation', { mutationRate: 0.5, elite: 2 }],
  ['no elitism', { mutationRate: 0.02, elite: 0 }],
  ['tournament k = 1', { mutationRate: 0.02, k: 1 }],
  ['population 10', { mutationRate: 0.02, populationSize: 10 }],
  ['all-or-nothing fitness', { mutationRate: 0.02 }, false],
];

export function StringSettings(): ReactElement {
  const rows = ROWS.map(([label, options, graded = true]) => {
    const run = [...evolve(stringProblem(TARGET, graded), 0, { populationSize: 120, generations: 400, ...options })];
    const best = run.map((g) => matches(g.population[0]));
    const drops = best.slice(1).filter((b, i) => b < best[i]).length;
    return { label, best: best[best.length - 1], generations: run.length, drops };
  });
  return (
    <table className="data">
      <thead><tr><th>setup</th><th style={{ textAlign: 'right' }}>best</th><th style={{ textAlign: 'right' }}>generations</th><th style={{ textAlign: 'right' }}>times the best got worse</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className={r.best < TARGET.length ? 'worse' : ''}>
            <td>{r.label}</td>
            <td style={{ textAlign: 'right' }}>{r.best}/{TARGET.length}</td>
            <td style={{ textAlign: 'right' }}>{r.generations}</td>
            <td style={{ textAlign: 'right' }}>{r.drops}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
