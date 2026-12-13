import { useMemo, useState, type ReactElement } from 'react';
import { rankShares, rouletteShares, tournamentShares } from '../lib/ga';
import { PyRandom } from '../lib/pyrandom';

type Method = 'roulette' | 'tournament' | 'rank';
type Scenario = 'spread' | 'outlier' | 'shifted';

const BASE = [28, 25, 23, 22, 20, 19, 17, 16, 14, 11];
const SCENARIOS: Record<Scenario, { label: string; fitness: number[]; note: string }> = {
  spread: { label: 'an ordinary spread', fitness: BASE, note: 'Fitness from 11 to 28: every method favours the top, by different amounts.' },
  outlier: { label: 'one outlier', fitness: [280, ...BASE.slice(1)], note: 'The best individual is ten times fitter than before. Roulette hands it most of the wheel; tournament and rank do not notice, because its rank has not changed.' },
  shifted: { label: 'everyone + 1000', fitness: BASE.map((f) => f + 1000), note: 'The same population with 1000 added to every fitness. Nothing about who is better has changed, but roulette now picks almost uniformly: the pressure has vanished.' },
};
const DRAWS = 1000;
const W = 640, H = 190, PAD = { l: 34, r: 8, t: 12, b: 34 };

function shares(method: Method, fitness: number[], k: number): number[] {
  if (method === 'roulette') return rouletteShares(fitness);
  if (method === 'rank') return rankShares(fitness.length);
  return tournamentShares(fitness.length, k);
}

function draw(method: Method, fitness: number[], k: number, seed: number): number[] {
  const r = new PyRandom(seed), n = fitness.length, counts = Array(n).fill(0);
  const p = shares(method, fitness, k);
  const cumulative = p.map((_, i) => p.slice(0, i + 1).reduce((a, b) => a + b, 0));
  const indices = Array.from({ length: n }, (_, i) => i);
  for (let t = 0; t < DRAWS; t++) {
    if (method === 'tournament') counts[Math.min(...r.sample(indices, k))]++;
    else {
      const u = r.random();
      counts[Math.min(n - 1, cumulative.findIndex((c) => u < c))]++;
    }
  }
  return counts.map((c) => c / DRAWS);
}

export default function SelectionPressure(): ReactElement {
  const [method, setMethod] = useState<Method>('roulette');
  const [scenario, setScenario] = useState<Scenario>('spread');
  const [k, setK] = useState(3);
  const [seed, setSeed] = useState(1);
  const fitness = SCENARIOS[scenario].fitness;
  const n = fitness.length;
  const p = shares(method, fitness, k);
  const observed = useMemo(() => draw(method, fitness, k, seed), [method, scenario, k, seed]);
  const top = Math.max(0.3, ...p, ...observed);
  const bw = (W - PAD.l - PAD.r) / n;
  const y = (v: number): number => Math.round((PAD.t + (H - PAD.t - PAD.b) * (1 - v / top)) * 100) / 100;
  const pressure = p[0] * n;

  return (
    <div className="playground">
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Selection">
          {(['roulette', 'tournament', 'rank'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={m === method} onClick={() => setMethod(m)}>{m}</button>
          ))}
        </div>
        {method === 'tournament' && (
          <label className="param">k = <b>{k}</b>
            <input type="range" min={1} max={n} value={k} onChange={(e) => setK(Number(e.target.value))} />
          </label>
        )}
        <label className="param">population
          <select value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)}>
            {(Object.keys(SCENARIOS) as Scenario[]).map((s) => <option key={s} value={s}>{SCENARIOS[s].label}</option>)}
          </select>
        </label>
        <button type="button" className="btn" onClick={() => setSeed((s) => s + 1)}>draw {DRAWS} parents again</button>
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Chance of being chosen as a parent under ${method} selection`}>
        {(top > 0.5 ? [0, 0.2, 0.4, 0.6, 0.8, 1] : [0, 0.1, 0.2, 0.3, 0.4, 0.5]).filter((v) => v <= top).map((v) => (
          <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 6} y={y(v)}>{Math.round(v * 100)}%</text></g>
        ))}
        <line className="sel-even" x1={PAD.l} x2={W - PAD.r} y1={y(1 / n)} y2={y(1 / n)} />
        {fitness.map((f, i) => {
          const x = PAD.l + i * bw;
          return (
            <g key={i}>
              <rect className="sel-bar" x={x + bw * 0.18} width={bw * 0.64} y={y(Math.min(p[i], top))} height={Math.max(0, H - PAD.b - y(Math.min(p[i], top)))} />
              <line className="sel-obs" x1={x + bw * 0.12} x2={x + bw * 0.88} y1={y(Math.min(observed[i], top))} y2={y(Math.min(observed[i], top))} />
              <text className="sw-tick" x={x + bw / 2} y={H - PAD.b + 13}>{f}</text>
              <text className="sw-tick" x={x + bw / 2} y={H - PAD.b + 25}>#{i + 1}</text>
            </g>
          );
        })}
      </svg>
      <ul className="legend">
        <li><span className="swatch box sel" /> chance of being chosen</li>
        <li><span className="swatch line sel-obs-l" /> share of {DRAWS} draws</li>
        <li><span className="swatch line sel-even-l" /> no selection at all, 1 in {n}</li>
        <li>bottom: fitness, then rank</li>
      </ul>
      <p className="stats">
        <span>the best is chosen <b>{pressure.toFixed(2)}×</b> as often as under random choice</span>
        <span>the worst <b>{(p[n - 1] * n).toFixed(2)}×</b></span>
      </p>
      <p className="muted small-text">{SCENARIOS[scenario].note}{method === 'tournament' && k === 1 ? ' With k = 1 the tournament is a random pick: no pressure.' : ''}{method === 'tournament' && k === n ? ` With k = ${n} the tournament always holds everyone, so the best always wins.` : ''}</p>
    </div>
  );
}
