/* Constraint satisfaction, following 03_constraint_satisfaction.ipynb: one binary-constraint CSP
   type, backtracking_search with pluggable variable choice (mrv), value order (lcv) and inference
   (forward_check, or MAC: ac3 after every assignment), ac3 itself, min-conflicts for N-Queens with
   the row and diagonal counters of the homework, and the tree algorithm with a cycle cutset.

   Variables and values are small integers. During backtracking the domains are emulated Python
   sets (pyset.ts), because the notebook's "values in any order" is a set's iteration order, which
   shifts as values are pruned and restored; with it every count and tie-break matches the notebook,
   and csp.test.ts compares assignment counts and solutions with it. Snapshots show domains sorted. */

import { PySet } from './pyset';

export interface Csp {
  names: string[];
  /** The order the naive "first unassigned" choice walks. */
  order: number[];
  domains: number[][];
  neighbours: number[][];
  /** May variable a be x while b is y? */
  ok: (a: number, x: number, b: number, y: number) => boolean;
  valueNames?: string[];
}

export const cloneDomains = (d: number[][]) => d.map((x) => [...x]);

/* ---------- the problems ---------- */

export const COLOURS = ['red', 'green', 'blue'];
export const AUSTRALIA = ['WA', 'NT', 'SA', 'Q', 'NSW', 'V', 'T'];
export const AUSTRALIA_BORDERS: [string, string][] = [
  ['WA', 'NT'], ['WA', 'SA'], ['NT', 'SA'], ['NT', 'Q'], ['SA', 'Q'], ['SA', 'NSW'], ['SA', 'V'], ['Q', 'NSW'], ['NSW', 'V'],
];

export function australia(order: string[] = AUSTRALIA, colours = 3): Csp {
  const idx = (s: string) => AUSTRALIA.indexOf(s);
  const neighbours = AUSTRALIA.map(() => [] as number[]);
  for (const [a, b] of AUSTRALIA_BORDERS) { neighbours[idx(a)].push(idx(b)); neighbours[idx(b)].push(idx(a)); }
  return {
    names: AUSTRALIA, order: order.map(idx), neighbours,
    domains: AUSTRALIA.map(() => Array.from({ length: colours }, (_, i) => i)),
    ok: (_a, x, _b, y) => x !== y, valueNames: COLOURS,
  };
}

export function queens(n: number): Csp {
  const cols = Array.from({ length: n }, (_, i) => i);
  return {
    names: cols.map((c) => `Q${c + 1}`), order: cols,
    domains: cols.map(() => [...cols]),
    neighbours: cols.map((c) => cols.filter((d) => d !== c)),
    ok: (a, x, b, y) => x !== y && Math.abs(a - b) !== Math.abs(x - y),
  };
}

/** Squares are numbered r*9 + c; values are the digits 1..9; givens have a one-value domain. */
export function sudoku(puzzle: number[][]): Csp {
  const cells = Array.from({ length: 81 }, (_, i) => i);
  const peers = (v: number) => {
    const r = Math.floor(v / 9), c = v % 9, br = r - (r % 3), bc = c - (c % 3);
    return cells.filter((w) => w !== v && (Math.floor(w / 9) === r || w % 9 === c || (Math.floor(w / 9) - (Math.floor(w / 9) % 3) === br && (w % 9) - ((w % 9) % 3) === bc)));
  };
  return {
    names: cells.map((v) => `r${Math.floor(v / 9) + 1}c${(v % 9) + 1}`), order: cells,
    domains: cells.map((v) => (puzzle[Math.floor(v / 9)][v % 9] ? [puzzle[Math.floor(v / 9)][v % 9]] : [1, 2, 3, 4, 5, 6, 7, 8, 9])),
    neighbours: cells.map(peers),
    ok: (_a, x, _b, y) => x !== y,
  };
}

/* ---------- backtracking search ---------- */

export type Inference = 'none' | 'fc' | 'mac';
export interface Options { mrv: boolean; lcv: boolean; inference: Inference }
/** A value removed from a domain: [variable, value, the variable whose assignment removed it]. */
export type Removal = [variable: number, value: number, by: number];

export type BtEvent =
  | { kind: 'select'; v: number; why: string }
  | { kind: 'skip'; v: number; value: number; clash: number }
  | { kind: 'assign'; v: number; value: number; removed: Removal[] }
  | { kind: 'wipeout'; v: number; value: number; emptied: number; removed: Removal[] }
  | { kind: 'undo'; v: number; value: number }
  | { kind: 'fail'; v: number }
  | { kind: 'solved' }
  | { kind: 'unsolvable' };

export interface BtStep {
  event: BtEvent;
  assignment: (number | undefined)[];
  domains: number[][];
  /** For every value currently missing from a domain, who removed it. */
  removedBy: Map<string, number>;
  assignments: number;
  backtracks: number;
}

export function* backtracking(csp: Csp, opts: Options): Generator<BtStep> {
  const domains = csp.domains.map((d) => new PySet(d));
  const assignment: (number | undefined)[] = csp.names.map(() => undefined);
  const removedBy = new Map<string, number>();
  let assignments = 0, backtracks = 0;
  const assigned = () => assignment.filter((x) => x !== undefined).length;
  const snap = (event: BtEvent): BtStep => ({
    event, assignment: [...assignment], domains: domains.map((d) => d.values().sort((a, b) => a - b)), removedBy: new Map(removedBy), assignments, backtracks,
  });
  const unassignedDegree = (v: number) => csp.neighbours[v].filter((w) => assignment[w] === undefined).length;

  const select = (): { v: number; why: string } => {
    const free = csp.order.filter((v) => assignment[v] === undefined);
    if (!opts.mrv) return { v: free[0], why: 'the first unassigned variable in the fixed order' };
    // min over (domain size, -degree): the first in order wins a full tie, like Python's min()
    let best = free[0];
    for (const v of free) {
      const a = [domains[v].size, -unassignedDegree(v)], b = [domains[best].size, -unassignedDegree(best)];
      if (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])) best = v;
    }
    const size = domains[best].size;
    const tied = free.filter((v) => domains[v].size === size).length;
    const values = `${size} value${size === 1 ? '' : 's'} left`;
    return { v: best, why: tied > 1 ? `MRV: ${tied} variables have ${values}; degree breaks the tie (${unassignedDegree(best)} unassigned neighbours)` : `MRV: the only variable with just ${values}` };
  };

  const ruleOut = (v: number, x: number) =>
    csp.neighbours[v].filter((w) => assignment[w] === undefined).reduce((s, w) => s + domains[w].values().filter((y) => !csp.ok(v, x, w, y)).length, 0);
  // sorted() is stable, so LCV's ties stay in the set's own order
  const values = (v: number) => (opts.lcv ? domains[v].values().map((x) => [x, ruleOut(v, x)]).sort((a, b) => a[1] - b[1]).map(([x]) => x) : domains[v].values());
  const clashWith = (v: number, x: number) => csp.neighbours[v].find((w) => assignment[w] !== undefined && !csp.ok(v, x, w, assignment[w]!));

  const remove = (removed: Removal[], w: number, y: number, by: number) => {
    domains[w].delete(y);
    removed.push([w, y, by]);
    removedBy.set(`${w}:${y}`, by);
  };
  const restore = (removed: Removal[]) => {
    for (const [w, y] of removed) { domains[w].add(y); removedBy.delete(`${w}:${y}`); }
  };

  /** forward_check: prune the unassigned neighbours; the emptied variable, or -1. */
  const forwardCheck = (v: number, x: number, removed: Removal[]): number => {
    for (const w of csp.neighbours[v]) {
      if (assignment[w] !== undefined) continue;
      for (const y of domains[w].values()) if (!csp.ok(v, x, w, y)) remove(removed, w, y, v);
      if (!domains[w].size) return w;
    }
    return -1;
  };

  /** MAC: fix v's domain to {x}, then ac3 from the arcs pointing at v. */
  const mac = (v: number, x: number, removed: Removal[]): number => {
    for (const y of domains[v].values()) if (y !== x) remove(removed, v, y, v);
    const queue: [number, number][] = csp.neighbours[v].filter((w) => assignment[w] === undefined).map((w) => [w, v]);
    while (queue.length) {
      const [X, Y] = queue.shift()!;
      let changed = false;
      const supports = domains[Y].values();
      for (const a of domains[X].values()) if (!supports.some((b) => csp.ok(X, a, Y, b))) { remove(removed, X, a, v); changed = true; }
      if (changed) {
        if (!domains[X].size) return X;
        for (const Z of csp.neighbours[X]) if (Z !== Y && assignment[Z] === undefined) queue.push([Z, X]);
      }
    }
    return -1;
  };

  function* backtrack(): Generator<BtStep, boolean> {
    if (assigned() === csp.names.length) return true;
    const { v, why } = select();
    yield snap({ kind: 'select', v, why });
    for (const x of values(v)) {
      const clash = clashWith(v, x);
      if (clash !== undefined) { yield snap({ kind: 'skip', v, value: x, clash }); continue; }
      assignment[v] = x;
      assignments++;
      const removed: Removal[] = [];
      const emptied = opts.inference === 'fc' ? forwardCheck(v, x, removed) : opts.inference === 'mac' ? mac(v, x, removed) : -1;
      if (emptied >= 0) {
        yield snap({ kind: 'wipeout', v, value: x, emptied, removed });
      } else {
        yield snap({ kind: 'assign', v, value: x, removed });
        if (yield* backtrack()) return true;
      }
      restore(removed);
      assignment[v] = undefined;
      backtracks++;
      yield snap({ kind: 'undo', v, value: x });
    }
    yield snap({ kind: 'fail', v });
    return false;
  }

  const ok = yield* backtrack();
  yield snap(ok ? { kind: 'solved' } : { kind: 'unsolvable' });
}

/** Run to the end: the assignment count, and the solution (or null). */
export function solve(csp: Csp, opts: Options) {
  let last: BtStep | undefined;
  for (const s of backtracking(csp, opts)) last = s;
  return { assignments: last!.assignments, backtracks: last!.backtracks, solution: last!.event.kind === 'solved' ? (last!.assignment as number[]) : null };
}

/* ---------- AC-3 ---------- */

export interface Ac3Step {
  arc: [number, number];
  removed: number[];
  /** Arcs checked since the previous step, this one included. */
  checked: number;
  domains: number[][];
  queue: [number, number][];
  wipeout: boolean;
}

/** ac3 from the notebook, yielding a step per arc that deleted something (and the final state). */
export function* ac3(csp: Csp, domainsIn = csp.domains, queueIn?: [number, number][]): Generator<Ac3Step, boolean> {
  const domains = cloneDomains(domainsIn);
  const queue: [number, number][] = queueIn ? [...queueIn] : csp.order.flatMap((X) => csp.neighbours[X].map((Y) => [X, Y] as [number, number]));
  let checked = 0;
  while (queue.length) {
    const [X, Y] = queue.shift()!;
    checked++;
    const removed = domains[X].filter((a) => !domains[Y].some((b) => csp.ok(X, a, Y, b)));
    if (!removed.length) continue;
    domains[X] = domains[X].filter((a) => !removed.includes(a));
    const wipeout = !domains[X].length;
    if (!wipeout) for (const Z of csp.neighbours[X]) if (Z !== Y) queue.push([Z, X]);
    yield { arc: [X, Y], removed, checked, domains: cloneDomains(domains), queue: [...queue], wipeout };
    checked = 0;
    if (wipeout) return false;
  }
  return true;
}

/* ---------- min-conflicts for N-Queens, with the homework's counters ---------- */

/** A small seeded generator (mulberry32), so a run can be replayed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Queens per row and per diagonal, so the conflicts of a square cost O(1). */
export class QueenCounters {
  rows: number[]; up: number[]; down: number[];
  constructor(public n: number) {
    this.rows = new Array(n).fill(0);
    this.up = new Array(2 * n - 1).fill(0); // row + col
    this.down = new Array(2 * n - 1).fill(0); // n - 1 - row + col
  }
  add(col: number, row: number, d: 1 | -1) {
    this.rows[row] += d; this.up[row + col] += d; this.down[this.n - 1 - row + col] += d;
  }
  /** Queens attacking square (col, row), not counting one standing on it. */
  attacks(col: number, row: number, standing: boolean) {
    return this.rows[row] + this.up[row + col] + this.down[this.n - 1 - row + col] - (standing ? 3 : 0);
  }
}

export type McStep =
  | { kind: 'start'; rows: number[]; h: number; counters: QueenCounters }
  | { kind: 'pick'; rows: number[]; h: number; col: number; conflicted: number[]; costs: number[]; counters: QueenCounters }
  | { kind: 'move'; rows: number[]; h: number; col: number; from: number; to: number; costs: number[]; counters: QueenCounters }
  | { kind: 'solved' | 'gaveUp'; rows: number[]; h: number; counters: QueenCounters };

const copyCounters = (c: QueenCounters) => Object.assign(new QueenCounters(c.n), { rows: [...c.rows], up: [...c.up], down: [...c.down] });

/** h = the number of attacking pairs. */
export function attackingPairs(rows: number[]) {
  let h = 0;
  for (let a = 0; a < rows.length; a++) for (let b = a + 1; b < rows.length; b++) if (rows[a] === rows[b] || Math.abs(rows[a] - rows[b]) === b - a) h++;
  return h;
}

/** The notebook's min_conflicts on N-Queens: a greedy start, then repair a random conflicted queen,
    moving it to a least-conflicted row with ties broken at random. */
export function* minConflicts(n: number, seed: number, maxSteps = 1000, greedy = true): Generator<McStep> {
  const random = rng(seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(random() * xs.length)];
  const c = new QueenCounters(n);
  const rows: number[] = [];
  for (let col = 0; col < n; col++) {
    // greedy: the row clashing least with the queens already placed; or a random row
    let row: number;
    if (greedy) {
      const costs = Array.from({ length: n }, (_, r) => c.attacks(col, r, false));
      const fewest = Math.min(...costs);
      row = pick(costs.flatMap((x, r) => (x === fewest ? [r] : [])));
    } else row = Math.floor(random() * n);
    rows.push(row);
    c.add(col, row, 1);
  }
  yield { kind: 'start', rows: [...rows], h: attackingPairs(rows), counters: copyCounters(c) };
  for (let step = 0; step < maxSteps; step++) {
    const conflicted = rows.flatMap((r, col) => (c.attacks(col, r, true) > 0 ? [col] : []));
    if (!conflicted.length) { yield { kind: 'solved', rows: [...rows], h: 0, counters: copyCounters(c) }; return; }
    const col = pick(conflicted);
    const costs = Array.from({ length: n }, (_, r) => c.attacks(col, r, r === rows[col]));
    yield { kind: 'pick', rows: [...rows], h: attackingPairs(rows), col, conflicted, costs, counters: copyCounters(c) };
    const fewest = Math.min(...costs);
    const to = pick(costs.flatMap((x, r) => (x === fewest ? [r] : [])));
    const from = rows[col];
    c.add(col, from, -1); c.add(col, to, 1); rows[col] = to;
    yield { kind: 'move', rows: [...rows], h: attackingPairs(rows), col, from, to, costs, counters: copyCounters(c) };
  }
  yield { kind: 'gaveUp', rows: [...rows], h: attackingPairs(rows), counters: copyCounters(c) };
}

/** The same algorithm without snapshots, for large n: steps taken, or -1 if the budget ran out. */
export function minConflictsFast(n: number, seed: number, maxSteps = 100000): { steps: number; rows: number[] } {
  const random = rng(seed);
  const c = new QueenCounters(n);
  const rows = new Array<number>(n);
  const ties: number[] = [];
  const bestRow = (col: number, current: number) => {
    let fewest = Infinity;
    ties.length = 0;
    for (let r = 0; r < n; r++) {
      const x = c.attacks(col, r, r === current);
      if (x < fewest) { fewest = x; ties.length = 0; }
      if (x === fewest) ties.push(r);
    }
    return ties[Math.floor(random() * ties.length)];
  };
  for (let col = 0; col < n; col++) { rows[col] = bestRow(col, -1); c.add(col, rows[col], 1); }
  const conflicted: number[] = [];
  for (let step = 0; step < maxSteps; step++) {
    conflicted.length = 0;
    for (let col = 0; col < n; col++) if (c.attacks(col, rows[col], true) > 0) conflicted.push(col);
    if (!conflicted.length) return { steps: step, rows };
    const col = conflicted[Math.floor(random() * conflicted.length)];
    const to = bestRow(col, rows[col]);
    c.add(col, rows[col], -1); c.add(col, to, 1); rows[col] = to;
  }
  return { steps: -1, rows };
}

/* ---------- tree-structured CSPs and cutset conditioning ---------- */

export type TreeStep =
  | { kind: 'condition'; cutValue: number; domains: number[][]; removed: [number, number][] }
  | { kind: 'revise'; parent: number; child: number; removed: number[]; domains: number[][] }
  | { kind: 'assign'; v: number; value: number; parent: number | null; assignment: (number | undefined)[]; domains: number[][] }
  | { kind: 'empty'; v: number; domains: number[][] }
  | { kind: 'solved'; assignment: (number | undefined)[]; domains: number[][] }
  | { kind: 'unsolvable'; domains: number[][] };

/**
 * Cutset conditioning with one cutset variable: for each of its values, prune it from the
 * neighbours, then solve what is left (a forest) with the tree algorithm: make each arc
 * parent → child consistent from the leaves up, then assign from the roots down, each variable taking
 * any value consistent with its parent. No backtracking is ever needed.
 * `order` lists the remaining variables with every parent before its children; `parent[v]` is v's
 * parent in the forest, or null for a root.
 */
export function* cutsetSolve(csp: Csp, cut: number, order: number[], parent: (number | null)[]): Generator<TreeStep> {
  for (const cutValue of csp.domains[cut]) {
    const domains = cloneDomains(csp.domains);
    domains[cut] = [cutValue];
    const removed: [number, number][] = [];
    for (const w of csp.neighbours[cut]) for (const y of [...domains[w]]) if (!csp.ok(cut, cutValue, w, y)) { domains[w] = domains[w].filter((z) => z !== y); removed.push([w, y]); }
    yield { kind: 'condition', cutValue, domains: cloneDomains(domains), removed };
    let dead = order.find((v) => !domains[v].length);
    for (let i = order.length - 1; i >= 0 && dead === undefined; i--) {
      const child = order[i], p = parent[child];
      if (p === null) continue;
      const gone = domains[p].filter((a) => !domains[child].some((b) => csp.ok(p, a, child, b)));
      domains[p] = domains[p].filter((a) => !gone.includes(a));
      yield { kind: 'revise', parent: p, child, removed: gone, domains: cloneDomains(domains) };
      if (!domains[p].length) dead = p;
    }
    if (dead !== undefined) { yield { kind: 'empty', v: dead, domains: cloneDomains(domains) }; continue; }
    const assignment: (number | undefined)[] = csp.names.map(() => undefined);
    assignment[cut] = cutValue;
    for (const v of order) {
      const p = parent[v];
      const value = domains[v].find((x) => p === null || csp.ok(v, x, p, assignment[p]!))!;
      assignment[v] = value;
      yield { kind: 'assign', v, value, parent: p, assignment: [...assignment], domains: cloneDomains(domains) };
    }
    yield { kind: 'solved', assignment, domains };
    return;
  }
  yield { kind: 'unsolvable', domains: cloneDomains(csp.domains) };
}
