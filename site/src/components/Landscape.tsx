import { useMemo, useState } from 'react';
import { anneal, climb, GLOBAL_MAX, restarts, STATES, VALUES, xOf } from '../lib/landscape';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* The notebook's landscape (objective(x)): hill climbing from a point you click, random restarts, and
   simulated annealing with an adjustable temperature. Higher is better here. */

type Mode = 'hill' | 'restarts' | 'anneal';
const W = 640, H = 230, PAD = { l: 14, r: 14, t: 26, b: 22 };
const MAXV = Math.max(...VALUES);
// Coordinates are rounded: Node (server render) and the browser can differ in the last digits of
// Math.exp, and unrounded numbers would make the hydrated SVG disagree with the server's HTML.
const r2 = (v: number) => Math.round(v * 100) / 100;
const x = (i: number) => r2(PAD.l + (i / (STATES - 1)) * (W - PAD.l - PAD.r));
const y = (v: number) => r2(PAD.t + (H - PAD.t - PAD.b) * (1 - v / (MAXV * 1.08)));
const curve = VALUES.map((v, i) => `${x(i)},${y(v)}`).join(' ');
const at = (xv: number) => Math.round((xv / 10) * (STATES - 1));
// [x, text, dx, dy]: nudged so no label sits on the curve.
const LABELS: [number, string, number, number][] = [[2.0, 'shoulder', -38, -6], [3.35, 'global maximum', 0, -10], [6.75, 'local maximum', 0, -10], [8.35, 'flat local maximum', 18, -12]];

export default function Landscape({ modes = ['hill', 'restarts'] as Mode[] }: { modes?: Mode[] }) {
  const [mode, setMode] = useState<Mode>(modes[0]);
  const [start, setStart] = useState(at(5.9));
  const [count, setCount] = useState(6);
  const [seed, setSeed] = useState(4);
  const [t0, setT0] = useState(0.6);
  const [cooling, setCooling] = useState(0.997);

  const climbPath = useMemo(() => climb(start), [start]);
  const runs = useMemo(() => restarts(count, seed), [count, seed]);
  const annealRun = useMemo(() => anneal(start, t0, cooling, 1500, seed, 12), [start, t0, cooling, seed]);
  // How often these settings reach the global maximum, over 50 runs from the same start.
  const successRate = useMemo(() => Array.from({ length: 50 }, (_, k) => anneal(start, t0, cooling, 1500, k + 1, 12).at(-1)!.state).filter((s) => Math.abs(s - GLOBAL_MAX) <= 2).length, [start, t0, cooling]);

  // Hill climbing and annealing replay their states; for annealing every 10th step is enough to watch.
  const frames = useMemo(() => (mode === 'anneal' ? annealRun.filter((_, k) => k % 10 === 0 || k === annealRun.length - 1) : climbPath.map((state) => ({ state }))), [mode, annealRun, climbPath]);
  const s = useStepper(frames as { state: number; temperature?: number }[], mode === 'anneal' ? 60 : 120);
  const here = s.step.state;
  const best = runs.reduce((a, r) => (VALUES[r.end] > VALUES[a.end] ? r : a), runs[0]);

  const onClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((((e.clientX - rect.left) / rect.width) * W - PAD.l) / (W - PAD.l - PAD.r)) * (STATES - 1));
    setStart(Math.max(0, Math.min(STATES - 1, i)));
  };

  const stuck = mode === 'hill' && s.atEnd;
  return (
    <div className="playground" tabIndex={-1} onKeyDown={mode !== 'restarts' ? stepperKeys(s) : undefined}>
      <div className="pg-options">
        {modes.length > 1 && (
          <div className="segmented" role="radiogroup" aria-label="Mode">
            {modes.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={m === mode} onClick={() => setMode(m)}>
                {m === 'hill' ? 'Hill climbing' : m === 'restarts' ? 'Random restarts' : 'Simulated annealing'}
              </button>
            ))}
          </div>
        )}
        {mode === 'restarts' && (
          <>
            <label className="param">restarts = <b>{count}</b><input type="range" min={1} max={20} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
            <button type="button" className="btn" onClick={() => setSeed(seed + 1)}>new random starts</button>
          </>
        )}
        {mode === 'anneal' && (
          <>
            <label className="param">T₀ = <b>{t0.toFixed(2)}</b><input type="range" min={0.01} max={1.5} step={0.01} value={t0} onChange={(e) => setT0(Number(e.target.value))} /></label>
            <label className="param">cooling = <b>{cooling}</b><input type="range" min={0.95} max={0.999} step={0.001} value={cooling} onChange={(e) => setCooling(Number(e.target.value))} /></label>
            <button type="button" className="btn" onClick={() => setSeed(seed + 1)}>another run</button>
          </>
        )}
        {mode !== 'restarts' && <span className="muted small-inline">click the curve to choose where to start</span>}
      </div>
      {mode !== 'restarts' && <StepControls stepper={s} label={mode === 'hill' ? 'Hill climbing' : 'Simulated annealing'} />}

      <svg className="landscape" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Objective function over the state space, with a shoulder, a global maximum, a local maximum and a flat local maximum" onClick={mode !== 'restarts' ? onClick : undefined}>
        <polygon points={`${x(0)},${y(0)} ${curve} ${x(STATES - 1)},${y(0)}`} className="ls-area" />
        <polyline points={curve} className="ls-curve" />
        {LABELS.map(([xv, text, dx, dy]) => {
          const i = at(xv);
          return <text key={text} x={x(i) + dx} y={y(VALUES[i]) + dy} className="ls-label">{text}</text>;
        })}
        {mode === 'hill' && (
          <>
            <polyline points={climbPath.slice(0, s.index + 1).map((i) => `${x(i)},${y(VALUES[i]) - 5}`).join(' ')} className="ls-path" />
            <circle cx={x(start)} cy={y(VALUES[start])} r={5} className="ls-start" />
            <circle cx={x(here)} cy={y(VALUES[here])} r={7} className={`ls-here${stuck && here !== GLOBAL_MAX ? ' stuck' : ''}`} />
          </>
        )}
        {mode === 'restarts' && runs.map((r, k) => (
          <g key={k} className={r === best ? 'ls-run best' : 'ls-run'}>
            <polyline points={r.path.map((i) => `${x(i)},${y(VALUES[i]) - 4}`).join(' ')} />
            <circle cx={x(r.start)} cy={y(VALUES[r.start])} r={3.5} className="ls-start" />
            <circle cx={x(r.end)} cy={y(VALUES[r.end])} r={5.5} className="ls-end" />
          </g>
        ))}
        {mode === 'anneal' && (
          <>
            {/* Dots, not a line: annealing jumps, and a line between jumps would cut through the air. */}
            {frames.slice(0, s.index + 1).map((p, k) => <circle key={k} cx={x(p.state)} cy={y(VALUES[p.state])} r={2.6} className="ls-trail" />)}
            <circle cx={x(start)} cy={y(VALUES[start])} r={5} className="ls-start" />
            <circle cx={x(here)} cy={y(VALUES[here])} r={7} className="ls-here" />
          </>
        )}
      </svg>

      {mode === 'hill' && (
        <p className={`verdict ${s.atEnd ? (here === GLOBAL_MAX ? 'good' : 'bad') : ''}`}>
          {!s.atEnd ? `Climbing from x = ${xOf(start).toFixed(2)}: each step moves to the higher neighbour.`
            : here === GLOBAL_MAX ? `Reached the global maximum in ${climbPath.length - 1} steps.`
            : `Stuck at x = ${xOf(here).toFixed(2)} after ${climbPath.length - 1} steps: both neighbours are lower (or level). This is not the global maximum, and hill climbing cannot tell.`}
        </p>
      )}
      {mode === 'restarts' && (
        <p className={`verdict ${best.end === GLOBAL_MAX ? 'good' : 'bad'}`}>
          {count} climbs from random starts; {runs.filter((r) => r.end === GLOBAL_MAX).length} reached the global maximum. Keep the best: {best.end === GLOBAL_MAX ? 'the global maximum.' : `x = ${xOf(best.end).toFixed(2)}, not the global maximum. More restarts make it likelier.`}
        </p>
      )}
      {mode === 'anneal' && (
        <p className="stats">
          <span>T = <b>{(s.step.temperature ?? 0).toFixed(4)}</b></span>
          <span>a step 0.1 worse is taken with probability <b>{Math.exp(-0.1 / Math.max(s.step.temperature ?? 1e-9, 1e-9)).toFixed(3)}</b></span>
          <span>these settings reach the global maximum in <b>{successRate}/50</b> runs</span>
        </p>
      )}
    </div>
  );
}
