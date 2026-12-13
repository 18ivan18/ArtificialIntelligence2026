import { useMemo, useState, type ReactElement } from 'react';
import { evolve, nonAttacking, queensProblem } from '../lib/ga';
import { GaChart } from './GaChart';
import { QueensBoard } from './QueensBoard';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

const GENERATIONS = 500;
const clashing = (rows: number[]): number[] => rows.flatMap((r, c) => (rows.some((r2, c2) => c2 !== c && (r2 === r || Math.abs(r2 - r) === Math.abs(c2 - c))) ? [c] : []));

interface Batch { solved: number; runs: number; medianGenerations: number; medianEvaluations: number }

function batch(populationSize: number, mutationRate: number): Batch {
  const lengths: number[] = [];
  let solved = 0;
  for (let seed = 0; seed < 100; seed++) {
    const run = [...evolve(queensProblem(8), seed, { populationSize, generations: GENERATIONS, mutationRate })];
    if (run[run.length - 1].solved) { solved++; lengths.push(run.length); }
  }
  lengths.sort((a, b) => a - b);
  const median = lengths.length ? lengths[Math.floor(lengths.length / 2)] : 0;
  return { solved, runs: 100, medianGenerations: median, medianEvaluations: median * populationSize };
}

export default function QueensEvolve(): ReactElement {
  const [seed, setSeed] = useState(1);
  const [populationSize, setPopulationSize] = useState(100);
  const [mutationRate, setMutationRate] = useState(0.05);
  const [stats, setStats] = useState<Batch | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useMemo(() => [...evolve(queensProblem(8), seed, { populationSize, generations: GENERATIONS, mutationRate })], [seed, populationSize, mutationRate]);
  const st = useStepper(run, 250);
  const g = st.step;
  const best = g.population[0];
  const last = run[run.length - 1];

  const measure = (): void => {
    setBusy(true);
    setTimeout(() => { setStats(batch(populationSize, mutationRate)); setBusy(false); }, 30);
  };

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(st)}>
      <div className="pg-options">
        <label className="param">seed
          <select value={seed} onChange={(e) => setSeed(Number(e.target.value))}>{Array.from({ length: 10 }, (_, s) => <option key={s}>{s}</option>)}</select>
        </label>
        <label className="param">population
          <select value={populationSize} onChange={(e) => { setPopulationSize(Number(e.target.value)); setStats(null); }}>{[20, 50, 100, 300].map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        <label className="param">mutation rate
          <select value={mutationRate} onChange={(e) => { setMutationRate(Number(e.target.value)); setStats(null); }}>{[0, 0.01, 0.05, 0.125, 0.3].map((x) => <option key={x} value={x}>{x}{x === 0.125 ? ' (1/8)' : ''}</option>)}</select>
        </label>
      </div>
      <StepControls stepper={st} label="Eight queens" />
      <p className={`now${g.solved ? ' goal' : ''}`}>
        {g.solved ? `Solved at generation ${g.generation}: ${(run.length * populationSize).toLocaleString('en')} boards evaluated.`
          : `Generation ${g.generation}: the best board has ${nonAttacking(best)} of 28 non-attacking pairs.${st.atEnd && !last.solved ? ` Out of generations; a GA never proves there is nothing better.` : ''}`}
      </p>
      <div className="bt-body">
        <div className="bt-view">
          <QueensBoard n={8} rows={best} badQueens={clashing(best)} label={`Best board of generation ${g.generation}: ${best.join('')}`} />
          <p className="muted small-text">The best individual, <code>{best.join('')}</code>; red queens are attacked.</p>
        </div>
        <div>
          <GaChart label="Best and mean non-attacking pairs per generation" upTo={st.index} max={28} total={run.length}
            series={[{ values: run.map((x) => x.fitness[0]), cls: 'train', label: 'best' }, { values: run.map((x) => x.fitness.reduce((a, b) => a + b, 0) / x.fitness.length), cls: 'test', label: 'mean' }]} />
          <div className="scale">
            <button type="button" className="btn" onClick={measure} disabled={busy}>{busy ? 'running…' : 'run seeds 0 to 99 with these settings'}</button>
            {stats && (
              <p className="stats" style={{ margin: 0 }}>
                <span>solved <b>{stats.solved}</b> of {stats.runs}</span>
                {stats.solved > 0 && <span>median <b>{stats.medianGenerations}</b> generations, <b>{stats.medianEvaluations.toLocaleString('en')}</b> boards</span>}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
