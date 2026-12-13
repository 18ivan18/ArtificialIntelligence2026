import { useMemo, useState } from 'react';
import { minConflicts, minConflictsFast, type McStep } from '../lib/csp';
import { QueensBoard } from './QueensBoard';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* min_conflicts on N-Queens. Each repair is two steps: pick a random conflicted queen (its column
   shows how many queens would attack each square), then move it to a least-attacked row. Underneath,
   the counters the homework needs to reach n = 10,000: queens per row and per diagonal, so the
   conflicts of a square cost three lookups instead of a scan of the board. */

const SIZES = [4, 6, 8, 12, 16, 24];
const W = 330, H = 120, PAD = { l: 30, r: 10, t: 10, b: 22 };
const r2 = (v: number) => Math.round(v * 100) / 100;

export default function MinConflicts() {
  const [n, setN] = useState(8);
  const [seed, setSeed] = useState(1);
  const [greedy, setGreedy] = useState(true);
  const steps = useMemo(() => [...minConflicts(n, seed, 400, greedy)], [n, seed, greedy]);
  const st = useStepper(steps, 700);
  const step = st.step;
  const [scale, setScale] = useState<{ n: number; steps: number; ms: number }[] | null>(null);
  const [running, setRunning] = useState(false);

  const hs = steps.filter((s) => s.kind !== 'pick').map((s) => s.h);
  const done = steps.slice(0, st.index + 1).filter((s) => s.kind === 'move').length;
  const hMax = Math.max(1, ...hs);
  const x = (i: number) => r2(PAD.l + (i / Math.max(1, hs.length - 1)) * (W - PAD.l - PAD.r));
  const y = (h: number) => r2(PAD.t + (H - PAD.t - PAD.b) * (1 - h / hMax));
  const conflicted = step.rows.flatMap((r, c) => (step.rows.some((r2_, c2) => c2 !== c && (r2_ === r || Math.abs(r2_ - r) === Math.abs(c2 - c))) ? [c] : []));

  const message = (s: McStep) => {
    switch (s.kind) {
      case 'start': return `${greedy ? 'Greedy start: each queen, left to right, takes a row that clashes least with those already placed' : 'Random start: every queen on a random row'}. h = ${s.h} attacking pairs.`;
      case 'pick': {
        const fewest = Math.min(...s.costs);
        return `${s.conflicted.length} queens are in conflict; pick one at random: column ${s.col + 1}. The numbers are how many queens would attack each square of that column; the fewest is ${fewest}.`;
      }
      case 'move': return s.from === s.to ? `Its own row is already a least-conflicted one, so it stays (a sideways move). h = ${s.h}.` : `Move it from row ${s.from + 1} to row ${s.to + 1}. h = ${s.h}.`;
      case 'solved': return `No queen attacked: solved after ${done} repairs.`;
      case 'gaveUp': return `Out of steps with h = ${s.h}: min-conflicts never proves anything, it just stops.`;
    }
  };

  const measure = () => {
    setRunning(true);
    // let the button repaint before the work blocks the page
    setTimeout(() => {
      const out = [10, 100, 1000, 10000].map((size) => { const t = performance.now(); const r = minConflictsFast(size, 1); return { n: size, steps: r.steps, ms: performance.now() - t }; });
      setScale(out);
      setRunning(false);
    }, 30);
  };

  const c = step.counters;
  const touched = step.kind === 'pick' || step.kind === 'move' ? step.col : undefined;
  const row = touched === undefined ? undefined : step.rows[touched];

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(st)}>
      <div className="pg-options">
        <label className="param">n
          <select value={n} onChange={(e) => setN(Number(e.target.value))}>{SIZES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </label>
        <div className="segmented" role="radiogroup" aria-label="Start">
          <button type="button" role="radio" aria-checked={greedy} onClick={() => setGreedy(true)}>greedy start</button>
          <button type="button" role="radio" aria-checked={!greedy} onClick={() => setGreedy(false)}>random start</button>
        </div>
        <button type="button" className="btn" onClick={() => setSeed((s) => s + 1)}>another run</button>
      </div>
      <StepControls stepper={st} label="Min-conflicts" />
      <p className={`now ${step.kind === 'solved' ? 'goal' : step.kind === 'gaveUp' ? 'skip' : ''}`}>{message(step)}</p>
      <div className="bt-body">
        <div className="bt-view">
          <QueensBoard n={n} rows={step.rows} focusCol={step.kind === 'pick' || step.kind === 'move' ? step.col : undefined}
            numbers={step.kind === 'pick' ? { col: step.col, values: step.costs, best: step.costs.flatMap((v, r) => (v === Math.min(...step.costs) ? [r] : [])) } : undefined}
            badQueens={conflicted} label={`${n}-queens board with ${step.h} attacking pairs`} />
        </div>
        <div>
          <p className="stats">
            <span>h <b>{step.h}</b></span>
            <span>repairs <b>{done}</b></span>
            <span>queens in conflict <b>{conflicted.length}</b></span>
          </p>
          <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Attacking pairs after each repair">
            {[0, hMax].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 6} y={y(v)}>{v}</text></g>)}
            <polyline points={hs.slice(0, done + 1).map((h, i) => `${x(i)},${y(h)}`).join(' ')} className="acc-line train" />
            <text className="axis-label" x={PAD.l} y={H - 6}>start</text>
            <text className="axis-label end" x={W - PAD.r} y={H - 6}>{hs.length - 1} repairs</text>
          </svg>
          <p className="muted small-text">h, the number of attacking pairs, after each repair. It does not fall every step: a queen may already sit on a best row, and ties are broken at random.</p>
          {n <= 12 && (
            <div className="counters">
              <p className="muted small-text">The homework's counters (queens per line). Square (row r, column c) is attacked by rows[r] + diag₁[r + c] + diag₂[n − 1 − r + c] queens, minus 3 for one standing on it.</p>
              {([['rows', c.rows, row], ['diag₁ (r + c)', c.up, row === undefined ? undefined : row + touched!], ['diag₂ (n − 1 − r + c)', c.down, row === undefined ? undefined : n - 1 - row + touched!]] as const).map(([label, arr, hi]) => (
                <div key={label} className="counter-row"><span className="cr-label">{label}</span>{arr.map((v, i) => <span key={i} className={`cr${v > 1 ? ' over' : ''}${i === hi ? ' hi' : ''}`}>{v}</span>)}</div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="scale">
        <button type="button" className="btn" onClick={measure} disabled={running}>{running ? 'running…' : 'run n = 10 … 10,000 in this browser'}</button>
        {scale && (
          <table className="frontier">
            <thead><tr><th style={{ textAlign: 'right' }}>n</th><th style={{ textAlign: 'right' }}>repairs</th><th style={{ textAlign: 'right' }}>time</th></tr></thead>
            <tbody>{scale.map((r) => <tr key={r.n}><td style={{ textAlign: 'right' }}>{r.n.toLocaleString('en')}</td><td style={{ textAlign: 'right' }}>{r.steps < 0 ? 'gave up' : r.steps}</td><td style={{ textAlign: 'right' }}>{r.ms < 10 ? r.ms.toFixed(1) : Math.round(r.ms)} ms</td></tr>)}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}
