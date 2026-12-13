import { describe, expect, it } from 'vitest';
import { PyRandom } from './pyrandom';
import {
  cycleCrossover, evolve, GENES, mutateString, onePoint, pmx, queensProblem, rankShares, rouletteShares, stringProblem,
  tournamentShares, twoPoint, type GaProblem,
} from './ga';
import ref from './__fixtures__/ga.json';

const replay = <T,>(problem: GaProblem<T>, seed: number, options: Parameters<typeof evolve>[2]) => [...evolve(problem, seed, options)];

describe('PyRandom reproduces Python\'s random module', () => {
  it('random, getrandbits, randrange, choices and both branches of sample', () => {
    const r = new PyRandom(0);
    expect(Array.from({ length: 5 }, () => r.random())).toEqual(ref.raw.random);
    expect([1, 5, 17, 31, 32].map((k) => r.getrandbits(k))).toEqual(ref.raw.bits);
    expect([...Array.from({ length: 10 }, () => r.randrange(23)), ...Array.from({ length: 5 }, () => r.randrange(3, 9))]).toEqual(ref.raw.randrange);
    expect(r.choices(GENES, 23).join('')).toBe(ref.raw.choices);
    const range = (n: number) => Array.from({ length: n }, (_, i) => i);
    expect(r.sample(range(12), 3)).toEqual(ref.raw.samplePool);
    expect(r.sample(range(120), 3)).toEqual(ref.raw.sampleSet);
    expect(r.sample(range(200), 10)).toEqual(ref.raw.sampleBig);
  });

  it('seeds wider than 32 bits', () => {
    const r = new PyRandom(12345678901);
    expect(Array.from({ length: 3 }, () => r.random())).toEqual(ref.raw.bigSeed);
  });
});

describe('operators match the notebook', () => {
  it('one-point, two-point and string mutation', () => {
    const r = new PyRandom(7);
    for (const c of ref.crossovers) {
      expect(r.choices(GENES, 10).join('')).toBe(c.m);
      expect(r.choices(GENES, 10).join('')).toBe(c.f);
      expect(onePoint(r, c.m, c.f)).toEqual(c.one);
      expect(twoPoint(r, c.m, c.f)).toEqual(c.two);
      expect(mutateString(r, c.m, 0.3)).toBe(c.mutated);
    }
  });

  it('PMX and cycle crossover give the README\'s examples and always return permutations', () => {
    const p1 = [1, 2, 3, 4, 5, 6, 7, 8, 9], p2 = [4, 5, 2, 1, 8, 7, 6, 9, 3];
    expect(pmx(p2, p1, 3, 6)).toEqual([4, 2, 3, 1, 8, 7, 6, 5, 9]);
    expect(pmx(p1, p2, 3, 6)).toEqual([1, 8, 2, 4, 5, 6, 7, 9, 3]);
    expect(cycleCrossover([1, 2, 3, 4, 5, 6, 7, 8], [2, 4, 6, 8, 7, 5, 3, 1])).toEqual([[1, 2, 6, 4, 7, 5, 3, 8], [2, 4, 3, 8, 5, 6, 7, 1]]);
    const r = new PyRandom(0);
    const [i, j] = r.sample(Array.from({ length: 10 }, (_, q) => q), 2).sort((a, b) => a - b);
    expect([pmx(p1, p2, i, j), pmx(p2, p1, i, j)]).toEqual(ref.pmxReadme);
    for (const { a, b, cycle } of ref.permutations) expect(cycleCrossover(a, b)).toEqual(cycle);
  });
});

describe('evolve replays the notebook generation by generation', () => {
  it.each(ref.strings.map((s) => [s.label, s] as const))('string, %s', (_, s) => {
    const run = replay(stringProblem(), 0, { populationSize: 120, generations: 400, mutationRate: s.mutation_rate, elite: s.elite });
    expect(run.map((g) => g.fitness[0])).toEqual(s.history);
    expect(run.map((g) => g.population[0])).toEqual(s.tops);
    expect(run.at(-1)!.population[0]).toBe(s.best);
  });

  it('eight queens, seed 1', () => {
    const run = replay(queensProblem(8), 1, { populationSize: 100, generations: 500, mutationRate: 0.05 });
    expect(run.map((g) => g.fitness[0])).toEqual(ref.queens.history);
    expect(run.map((g) => g.population[0])).toEqual(ref.queens.tops);
  });
});

describe('selection shares', () => {
  it('each sums to one, and tournament k = 1 is uniform', () => {
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    expect(sum(rouletteShares([17, 22, 16, 19]))).toBeCloseTo(1, 12);
    expect(sum(rankShares(10))).toBeCloseTo(1, 12);
    for (const k of [1, 2, 3, 5, 10]) expect(sum(tournamentShares(10, k))).toBeCloseTo(1, 12);
    expect(tournamentShares(10, 1)).toEqual(Array(10).fill(0.1));
    expect(tournamentShares(10, 10)[0]).toBe(1);
  });

  it('tournament shares agree with sampling', () => {
    const r = new PyRandom(3), n = 10, k = 3, counts = Array(n).fill(0);
    const ranks = Array.from({ length: n }, (_, i) => i);
    for (let t = 0; t < 200000; t++) counts[Math.min(...r.sample(ranks, k))]++;
    tournamentShares(n, k).forEach((p, i) => expect(counts[i] / 200000).toBeCloseTo(p, 2));
  });
});
