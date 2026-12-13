import { useMemo, useState, type ReactElement } from 'react';
import { diversity, evolve, fitsSchema, matches, stringProblem, TARGET, type GaOptions } from '../lib/ga';
import { GaChart } from './GaChart';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

interface Settings extends GaOptions { graded: boolean; seed: number }

const TUNED: Settings = { populationSize: 120, generations: 400, mutationRate: 0.02, elite: 2, k: 3, graded: true, seed: 0 };
const PRESETS: [string, Partial<Settings>][] = [
  ['as tuned', {}],
  ['no mutation', { mutationRate: 0 }],
  ['mutation 0.5', { mutationRate: 0.5 }],
  ['no elitism', { elite: 0 }],
  ['tournament k = 1', { k: 1 }],
  ['population 10', { populationSize: 10 }],
  ['all-or-nothing fitness', { graded: false }],
];
const SCHEMAS = [
  'the********************',
  '****university*********',
  '*******************ofia',
];
const L = TARGET.length;

function Letters({ s }: { s: string }): ReactElement {
  return <span className="genes small">{[...s].map((c, i) => <span key={i} className={`gene${c === TARGET[i] ? ' ok' : ''}`}>{c === ' ' ? '␣' : c}</span>)}</span>;
}

export default function EvolveString(): ReactElement {
  const [settings, setSettings] = useState<Settings>(TUNED);
  const [schema, setSchema] = useState(SCHEMAS[0]);
  const set = (patch: Partial<Settings>): void => setSettings({ ...settings, ...patch });

  const run = useMemo(() => {
    const gens = [...evolve(stringProblem(TARGET, settings.graded), settings.seed, settings)];
    return gens.map((g) => ({
      ...g,
      mean: g.population.reduce((a, s) => a + matches(s), 0) / g.population.length,
      diversity: diversity(g.population),
    }));
  }, [settings]);
  const st = useStepper(run, 60);
  const g = st.step;
  const last = run[run.length - 1];
  const schemaShare = useMemo(() => run.map((x) => x.population.filter((s) => fitsSchema(s, schema)).length / x.population.length), [run, schema]);
  const best = run.map((x) => matches(x.population[0]));
  const stuckFrom = best.findIndex((b) => b === best[best.length - 1]);

  const verdict = (): { cls: string; text: string } => {
    const evaluations = run.length * settings.populationSize;
    if (last.solved) return { cls: 'good', text: `Solved at generation ${last.generation}, after about ${evaluations.toLocaleString('en')} fitness evaluations.` };
    if (!settings.graded) return { cls: 'bad', text: 'Flat from the start. Every individual scores 0, so selection is a coin toss and the search has nothing to climb: a fitness with no gradient.' };
    if (last.diversity < 1.5) return { cls: 'warn', text: `A fast rise, then flat from generation ${stuckFrom} at ${best[best.length - 1]}/${L}. The population has collapsed onto one string (diversity ${last.diversity.toFixed(1)}) and nothing can introduce the missing letters: premature convergence.` };
    return { cls: 'bad', text: `Noise with no trend: diversity stays at ${last.diversity.toFixed(1)} and the best ends at ${best[best.length - 1]}/${L}. Too much mutation or too little selection, and the search is a random walk.` };
  };
  const v = verdict();

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(st)}>
      <div className="pg-options">
        {PRESETS.map(([label, patch]) => {
          const on = Object.entries({ ...TUNED, ...patch }).every(([key, value]) => key === 'seed' || settings[key as keyof Settings] === value);
          return <button key={label} type="button" className={`btn${on ? ' on' : ''}`} onClick={() => setSettings({ ...TUNED, ...patch, seed: settings.seed })}>{label}</button>;
        })}
      </div>
      <div className="pg-options" style={{ marginTop: '0.5rem' }}>
        <label className="param">population
          <select value={settings.populationSize} onChange={(e) => set({ populationSize: Number(e.target.value) })}>{[10, 30, 120, 500].map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        <label className="param">mutation rate
          <select value={settings.mutationRate} onChange={(e) => set({ mutationRate: Number(e.target.value) })}>{[0, 0.005, 0.02, 0.043, 0.1, 0.5].map((x) => <option key={x} value={x}>{x}{x === 0.043 ? ' (1/L)' : ''}</option>)}</select>
        </label>
        <label className="param">elite
          <select value={settings.elite} onChange={(e) => set({ elite: Number(e.target.value) })}>{[0, 1, 2, 10].map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        <label className="param">tournament k
          <select value={settings.k} onChange={(e) => set({ k: Number(e.target.value) })}>{[1, 2, 3, 5, 10].filter((x) => x <= settings.populationSize).map((x) => <option key={x}>{x}</option>)}</select>
        </label>
        <label className="param">seed
          <select value={settings.seed} onChange={(e) => set({ seed: Number(e.target.value) })}>{[0, 1, 2, 3, 4, 5].map((x) => <option key={x}>{x}</option>)}</select>
        </label>
      </div>
      <StepControls stepper={st} label="Evolution" />
      <p className={`verdict ${v.cls}`} style={{ marginTop: 0 }}>{v.text}</p>
      <div className="bt-body">
        <div>
          <p className="stats" style={{ marginTop: 0 }}>
            <span>generation <b>{g.generation}</b></span>
            <span>best <b>{matches(g.population[0])}/{L}</b></span>
            <span>mean <b>{g.mean.toFixed(1)}</b></span>
            <span>diversity <b>{g.diversity.toFixed(1)}</b></span>
          </p>
          <ol className="ga-pop">
            {g.population.slice(0, 12).map((s, i) => <li key={i}><Letters s={s} />{i < settings.elite && <span className="muted small-inline"> elite</span>}</li>)}
          </ol>
          <p className="muted small-text">The fittest 12 of {settings.populationSize}, best first. Green letters already match <code>{TARGET}</code>.</p>
        </div>
        <div>
          <GaChart
            label="Best and mean fitness, and diversity, per generation"
            series={[
              { values: best, cls: 'train', label: 'best' },
              { values: run.map((x) => x.mean), cls: 'test', label: 'mean' },
              { values: run.map((x) => x.diversity), cls: 'mean20', label: 'diversity' },
            ]}
            upTo={st.index} max={L} total={run.length}
          />
          <p className="muted small-text">Diversity is the number of positions on which two random members differ, on the same 0 to {L} scale.</p>
          <label className="param" style={{ marginTop: '0.8rem' }}>schema
            <select value={schema} onChange={(e) => setSchema(e.target.value)}>{SCHEMAS.map((s) => <option key={s} value={s}>{s}</option>)}</select>
          </label>
          <GaChart label={`Share of the population matching ${schema}`} series={[{ values: schemaShare, cls: 'cv', label: 'share of the population that is an instance' }]} upTo={st.index} max={1} total={run.length} />
          <p className="stats"><span>instances now <b>{Math.round(schemaShare[st.index] * settings.populationSize)}</b> of {settings.populationSize}</span></p>
        </div>
      </div>
    </div>
  );
}
