import { useMemo } from 'react';
import { adaboost, boostPredict, type Point } from '../lib/cart';
import data from '../data/dt2d.json';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* AdaBoost with decision stumps, round by round (the README's pseudocode). Each point is drawn as
   large as its weight: the examples the last stump got wrong grow, so the next stump focuses on them.
   The shading is the weighted vote of all stumps so far. */

const TRAIN = data.train as Point[], TEST = data.test as Point[];
const S = 300, GRID = 40;
// Rounded, so the server render and the browser agree (exp/log may differ in the last bits).
const r2 = (v: number) => Math.round(v * 100) / 100;

export default function AdaBoostTrace() {
  const rounds = useMemo(() => adaboost(TRAIN, 40), []);
  const steps = useMemo(() => rounds.map((r, k) => ({ round: r, k: k + 1 })), [rounds]);
  const s = useStepper(steps, 900);
  const { round, k } = s.step;
  const acc = (pts: Point[]) => pts.filter((p) => boostPredict(rounds, k, p[0], p[1]) === p[2]).length / pts.length;
  const cells = useMemo(() => {
    const out: { x: number; y: number; c: 0 | 1 }[] = [];
    for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) out.push({ x: i, y: j, c: boostPredict(rounds, k, (i + 0.5) / GRID, (j + 0.5) / GRID) });
    return out;
  }, [k, rounds]);
  const w = round.weightsBefore;
  const t = r2(round.stump.threshold * S);
  const vertical = round.stump.feature === 0;

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(s)}>
      <StepControls stepper={s} label="AdaBoost" />
      <div className="regions-body">
        <svg className="regions" viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`AdaBoost after ${k} stumps`}>
          <g shapeRendering="crispEdges">{cells.map((c) => <rect key={`${c.x}-${c.y}`} x={(c.x * S) / GRID} y={S - ((c.y + 1) * S) / GRID} width={S / GRID} height={S / GRID} className={`rg-cell c${c.c}`} />)}</g>
          {TRAIN.map((p, i) => <circle key={i} cx={p[0] * S} cy={(1 - p[1]) * S} r={r2(Math.max(1.5, Math.sqrt(w[i] * TRAIN.length) * 3))} className={`rg-pt c${p[2]}`} />)}
          {vertical
            ? <line x1={t} x2={t} y1={0} y2={S} className="stump-line" />
            : <line x1={0} x2={S} y1={S - t} y2={S - t} className="stump-line" />}
        </svg>
        <div>
          <p className="now">
            Round {k}: the best stump on these weights tests {vertical ? 'x' : 'y'} ≤ {round.stump.threshold.toFixed(3)} (dashed line), with weighted error{' '}
            <b>{round.error.toFixed(3)}</b>, so its vote is z = ½ log((1 − error) / error) = <b>{round.z.toFixed(3)}</b>.
          </p>
          <p className="stats">
            <span><b>{k}</b> stumps</span>
            <span>ensemble train <b>{acc(TRAIN).toFixed(3)}</b></span>
            <span>test <b>{acc(TEST).toFixed(3)}</b></span>
            <span>heaviest point: <b>{(Math.max(...w) * TRAIN.length).toFixed(1)}×</b> the starting weight</span>
          </p>
          <p className="muted small-text">
            Points are drawn as large as the weight this stump was trained on. After the round, correctly classified points are scaled by
            error / (1 − error) and everything is renormalised, so the misclassified ones grow. One stump can only cut the square in two; the
            shading is the weighted vote of all {k}.
          </p>
        </div>
      </div>
    </div>
  );
}
