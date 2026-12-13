import { describe, expect, it } from 'vitest';
import {
  ac3, attackingPairs, australia, AUSTRALIA, AUSTRALIA_BORDERS, backtracking, cutsetSolve, minConflicts, minConflictsFast,
  queens, solve, sudoku, type Csp, type Inference,
} from './csp';
import ref from './__fixtures__/csp.json';

/* The site's solver against 03_constraint_satisfaction.ipynb (scripts/csp_reference.py runs the
   notebook's own backtracking_search, mrv, lcv, forward_check and ac3). */

const POOR = ['WA', 'NT', 'NSW', 'Q', 'SA', 'V', 'T'];
const problem = (name: string): Csp => (name === 'australia' ? australia() : name === 'australiaPoor' ? australia(POOR) : queens(Number(name.slice(6))));
const consistent = (csp: Csp, a: number[]) => csp.neighbours.every((ns, v) => ns.every((w) => csp.ok(v, a[v], w, a[w])));

describe('backtracking search matches the notebook', () => {
  it('uses the notebook\'s map of Australia', () => {
    const borders = Object.fromEntries(AUSTRALIA.map((r) => [r, AUSTRALIA_BORDERS.flatMap(([a, b]) => (a === r ? [b] : b === r ? [a] : [])).sort()]));
    expect(borders).toEqual(ref.australiaNeighbours);
  });

  for (const [name, rows] of Object.entries(ref.runs)) {
    it.each(rows.map((r) => [`${r.mrv ? 'MRV ' : ''}${r.lcv ? 'LCV ' : ''}${r.fc ? 'FC' : ''}`.trim() || 'plain', r] as const))(`${name}, %s`, (_, r) => {
      const csp = problem(name);
      const got = solve(csp, { mrv: r.mrv, lcv: r.lcv, inference: r.fc ? 'fc' : 'none' });
      expect(got.assignments).toBe(r.assignments);
      const want = r.solution && csp.names.map((n, i) => (r.solution as Record<string, number>)[name.startsWith('queens') ? String(i) : n]);
      expect(got.solution).toEqual(want);
    });
  }

  it('sudoku: MRV + forward checking needs 81 assignments, the same as with LCV, and gives the same grid', () => {
    const got = solve(sudoku(ref.sudokuPuzzle), { mrv: true, lcv: false, inference: 'fc' });
    expect(got.assignments).toBe(ref.sudokuMrvFc.assignments);
    expect(got.solution).toEqual(ref.sudokuMrvFc.solution.flat());
    expect(solve(sudoku(ref.sudokuPuzzle), { mrv: true, lcv: true, inference: 'fc' }).assignments).toBe(ref.sudokuMrvLcvFc);
  });
});

describe('inference', () => {
  it('AC-3 alone solves the notebook\'s sudoku', () => {
    const csp = sudoku(ref.sudokuPuzzle);
    const run = ac3(csp);
    let r = run.next(), last = csp.domains;
    while (!r.done) { last = r.value.domains; r = run.next(); }
    expect(r.value).toBe(ref.sudokuAc3.ok);
    expect(csp.domains.flat().length).toBe(ref.sudokuAc3.before);
    expect(last).toEqual(ref.sudokuAc3.domains.flat());
  });

  it('after WA = red and Q = green, forward checking misses what AC-3 finds', () => {
    const csp = australia();
    const steps = [...backtracking(csp, { mrv: false, lcv: false, inference: 'fc' })];
    void steps;
    // the notebook's scenario, replayed with forward checking only
    const domains = csp.domains.map((d) => [...d]);
    const wa = AUSTRALIA.indexOf('WA'), q = AUSTRALIA.indexOf('Q');
    for (const [v, x] of [[wa, 0], [q, 1]] as const) {
      domains[v] = [x];
      for (const w of csp.neighbours[v]) if (w !== wa && w !== q) domains[w] = domains[w].filter((y) => y !== x);
    }
    expect(Object.fromEntries(AUSTRALIA.map((n, i) => [n, domains[i]]))).toEqual(ref.fcAfterWaQ);
    const run = ac3(csp, domains);
    let r = run.next();
    while (!r.done) r = run.next();
    expect(r.value).toBe(ref.ac3AfterWaQ);
  });

  it.each(['none', 'fc', 'mac'] as Inference[])('every solution found with %s inference is consistent', (inference) => {
    for (const name of ['australia', 'australiaPoor', 'queens6', 'queens8']) {
      const csp = problem(name);
      for (const mrv of [false, true]) for (const lcv of [false, true]) {
        const got = solve(csp, { mrv, lcv, inference });
        expect(got.solution && consistent(csp, got.solution)).toBe(true);
      }
    }
  });

  it('MAC never needs more assignments than forward checking', () => {
    for (const name of ['australiaPoor', 'queens6', 'queens8', 'queens10']) for (const mrv of [false, true]) for (const lcv of [false, true]) {
      expect(solve(problem(name), { mrv, lcv, inference: 'mac' }).assignments).toBeLessThanOrEqual(solve(problem(name), { mrv, lcv, inference: 'fc' }).assignments);
    }
  });

  it('the trace undoes every pruning: domains are back to full after a failed branch', () => {
    const csp = australia(POOR);
    for (const s of backtracking(csp, { mrv: false, lcv: false, inference: 'fc' })) {
      if (s.event.kind === 'undo') {
        const total = s.domains.flat().length;
        const removed = s.removedBy.size;
        expect(total + removed).toBe(21);
      }
    }
  });

  it('two colours cannot colour Australia, and every method proves it', () => {
    for (const inference of ['none', 'fc', 'mac'] as Inference[]) expect(solve(australia(AUSTRALIA, 2), { mrv: true, lcv: false, inference }).solution).toBeNull();
  });
});

describe('min-conflicts', () => {
  it('h counts attacking pairs: the worked 4-queens start [0, 0, 0, 0] has 6', () => {
    expect(attackingPairs([0, 0, 0, 0])).toBe(6);
    expect(attackingPairs([1, 3, 0, 2])).toBe(0);
  });

  it('solves N-Queens, the counters always agree with a recount, and h ends at 0', () => {
    for (const n of [4, 8, 20]) for (const seed of [1, 2, 3]) {
      let last;
      for (const s of minConflicts(n, seed, 2000)) {
        const c = s.counters;
        s.rows.forEach((r, col) => {
          const recount = s.rows.filter((r2, c2) => c2 !== col && (r2 === r || Math.abs(r2 - r) === Math.abs(c2 - col))).length;
          expect(c.attacks(col, r, true)).toBe(recount);
        });
        last = s;
      }
      expect(last!.kind).toBe('solved');
      expect(attackingPairs(last!.rows)).toBe(0);
    }
  });

  it('the step count stays flat as n grows', () => {
    for (const n of [100, 1000]) {
      const { steps, rows } = minConflictsFast(n, 7);
      expect(steps).toBeGreaterThanOrEqual(0);
      expect(steps).toBeLessThan(200);
      expect(attackingPairs(rows)).toBe(0);
    }
  });
});

describe('cutset conditioning', () => {
  const idx = (s: string) => AUSTRALIA.indexOf(s);
  const order = ['WA', 'NT', 'Q', 'NSW', 'V', 'T'].map(idx);
  const parent = [null, 'WA', 'NT', 'Q', 'NSW', null].map((p) => (p === null ? null : idx(p)));
  const parentOf = AUSTRALIA.map((n) => { const i = order.indexOf(idx(n)); return i < 0 ? null : parent[i]; });

  it('with SA as the cutset, the rest is a tree and is solved without backtracking', () => {
    const csp = australia();
    const steps = [...cutsetSolve(csp, idx('SA'), order, parentOf)];
    const last = steps.at(-1)!;
    expect(last.kind).toBe('solved');
    if (last.kind === 'solved') expect(consistent(csp, last.assignment as number[])).toBe(true);
    expect(steps.filter((s) => s.kind === 'condition')).toHaveLength(1);
  });

  it('with two colours every cutset value fails in the tree pass, which proves there is no solution', () => {
    const steps = [...cutsetSolve(australia(AUSTRALIA, 2), idx('SA'), order, parentOf)];
    expect(steps.filter((s) => s.kind === 'condition')).toHaveLength(2);
    expect(steps.filter((s) => s.kind === 'assign')).toHaveLength(0);
    expect(steps.at(-1)!.kind).toBe('unsolvable');
  });
});
