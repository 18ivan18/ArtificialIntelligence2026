/* The landscape from 02_informed_search.ipynb (`objective`), with hill climbing, random restarts and
   simulated annealing on it. States are 201 points on [0, 10]; each has two neighbours. Higher is
   better here, as in the notebook's picture. */

const bump = (x: number, centre: number, width: number, height: number) => height * Math.exp(-((x - centre) ** 2) / (2 * width ** 2));
const step = (x: number, centre: number, steepness: number, height: number) => height / (1 + Math.exp(-(x - centre) * steepness));

/** The notebook's objective(x), term for term. */
export function objective(x: number): number {
  return 0.16
    + step(x, 1.55, 6.0, 0.22)
    + bump(x, 3.35, 0.52, 0.82)
    + bump(x, 6.75, 0.40, 0.30)
    + Math.min(Math.max(bump(x, 8.35, 0.62, 0.40), 0), 0.20)
    - step(x, 9.30, 4.0, 0.20);
}

export const STATES = 201;
export const xOf = (i: number) => (i * 10) / (STATES - 1);
export const VALUES = Array.from({ length: STATES }, (_, i) => objective(xOf(i)));
export const GLOBAL_MAX = VALUES.indexOf(Math.max(...VALUES));

/** Hill climbing from state i: move to the better neighbour while it is strictly better. */
export function climb(start: number): number[] {
  const path = [start];
  let i = start;
  for (;;) {
    const options = [i - 1, i + 1].filter((j) => j >= 0 && j < STATES);
    const best = options.reduce((a, b) => (VALUES[b] > VALUES[a] ? b : a));
    if (VALUES[best] <= VALUES[i]) return path;
    i = best;
    path.push(i);
  }
}

/** Seeded pseudo-random numbers in [0, 1), so runs are reproducible. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648), s / 2147483648);
}

export interface Restart {
  start: number;
  path: number[];
  end: number;
}

/** Random-restart hill climbing: climb from `count` random starts, keep the best end. */
export function restarts(count: number, seed: number): Restart[] {
  const r = rng(seed);
  return Array.from({ length: count }, () => {
    const start = Math.floor(r() * STATES);
    const path = climb(start);
    return { start, path, end: path[path.length - 1] };
  });
}

export interface AnnealPoint {
  state: number;
  temperature: number;
  /** The proposed move: its state, how much worse it is (0 if better), and whether it was taken. */
  proposed: number;
  worseBy: number;
  accepted: boolean;
  /** exp(-ΔE / T) for a worse move, 1 for a better one. */
  probability: number;
}

/** Simulated annealing: random neighbour within ±reach; better is always taken, worse with
    probability exp(-ΔE / T); T falls geometrically from t0 by `cooling` each step. */
export function anneal(start: number, t0: number, cooling: number, steps: number, seed: number, reach = 6): AnnealPoint[] {
  const r = rng(seed);
  const out: AnnealPoint[] = [];
  let i = start, t = t0;
  for (let k = 0; k < steps; k++) {
    let j = i + Math.round((r() * 2 - 1) * reach);
    j = Math.max(0, Math.min(STATES - 1, j === i ? i + (r() < 0.5 ? -1 : 1) : j));
    const delta = VALUES[i] - VALUES[j]; // > 0 means j is worse
    const probability = delta <= 0 ? 1 : Math.exp(-delta / t);
    const accepted = r() < probability;
    out.push({ state: i, temperature: t, proposed: j, worseBy: Math.max(0, delta), accepted, probability });
    if (accepted) i = j;
    t *= cooling;
  }
  out.push({ state: i, temperature: t, proposed: i, worseBy: 0, accepted: false, probability: 0 });
  return out;
}
