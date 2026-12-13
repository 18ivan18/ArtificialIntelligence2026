import { describe, expect, it } from 'vitest';
import { romania } from '../data/romania';
import { hillClimb, idaStar, rbfs } from './linearMemory';
import { anneal, climb, GLOBAL_MAX, objective, restarts, STATES, VALUES, xOf } from './landscape';
import notebook from './__fixtures__/notebook.json';

const extra = notebook._extra;
const cities = Object.keys(romania.nodes).sort();

describe('matches 02_informed_search.ipynb', () => {
  it.each(cities)('hill_climbing from %s', (start) => {
    const last = hillClimb(romania, start).at(-1)!;
    expect([last.path, last.cost]).toEqual([extra.hill[start as keyof typeof extra.hill].path, extra.hill[start as keyof typeof extra.hill].cost]);
  });

  it.each(cities)('ida_star from %s', (start) => {
    const steps = idaStar(romania, start);
    const last = steps.at(-1)!;
    const e = extra.ida[start as keyof typeof extra.ida];
    expect([last.result?.path, last.result?.cost, last.round, last.expansions]).toEqual([e.path, e.cost, e.rounds, e.expansions]);
  });

  it.each(cities)('rbfs from %s', (start) => {
    const last = rbfs(romania, start).at(-1)!;
    const e = extra.rbfs[start as keyof typeof extra.rbfs];
    expect([last.result?.path, last.result?.cost, last.expansions]).toEqual([e.path, e.cost, e.expansions]);
  });

  it('the landscape is the notebook objective(x)', () => {
    extra.landscape.x.forEach((x, i) => expect(objective(x)).toBeCloseTo(extra.landscape.y[i], 12));
  });
});

describe('the landscape', () => {
  it('has its global maximum at x = 3.35', () => {
    expect(xOf(GLOBAL_MAX)).toBeCloseTo(3.35, 1);
  });

  it('strands a hill climber that starts near the local maximum', () => {
    const end = climb(Math.round(5.9 * 20)).at(-1)!;
    expect(xOf(end)).toBeCloseTo(6.75, 1);
    expect(VALUES[end]).toBeLessThan(VALUES[GLOBAL_MAX]);
  });

  it('random restarts find the global maximum', () => {
    expect(restarts(8, 3).some((r) => r.end === GLOBAL_MAX)).toBe(true);
  });

  it('annealing slowly enough escapes the local maximum that hill climbing stops on', () => {
    const start = climb(Math.round(5.9 * 20)).at(-1)!; // the local maximum, as the grid has it
    expect(climb(start)).toEqual([start]); // hill climbing does not move at all from there
    const escapes = (t0: number, cooling: number, steps: number) =>
      Array.from({ length: 50 }, (_, k) => anneal(start, t0, cooling, steps, k + 1, 12).at(-1)!.state).filter((x) => Math.abs(x - GLOBAL_MAX) <= 2).length;
    expect(escapes(0.6, 0.997, 1500)).toBeGreaterThanOrEqual(30); // slow cooling: most runs reach the top
    expect(escapes(0.6, 0.95, 150)).toBeLessThan(15); // fast cooling: most freeze where they started
    // and with no heat it behaves like hill climbing: never takes a worse step
    const cold = anneal(start, 1e-9, 1, 200, 1);
    expect(cold.every((p) => !p.accepted || p.worseBy === 0)).toBe(true);
    expect(STATES).toBe(201);
  });
});
