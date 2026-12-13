import { PyRandom } from './pyrandom';

export interface GaProblem<T> {
  randomIndividual: (r: PyRandom) => T;
  fitness: (x: T) => number;
  crossover: (r: PyRandom, mother: T, father: T) => [T, T];
  mutate: (r: PyRandom, x: T, rate: number) => T;
  solvedAt?: number;
}

export interface GaOptions {
  populationSize: number;
  generations: number;
  mutationRate: number;
  elite: number;
  k: number;
}

export const TUNED: GaOptions = { populationSize: 100, generations: 200, mutationRate: 0.05, elite: 2, k: 3 };

export interface Generation<T> {
  generation: number;
  population: T[];
  fitness: number[];
  solved: boolean;
}

export function select<T>(r: PyRandom, scored: T[], fitness: (x: T) => number, k: number): T {
  const picked = r.sample(scored, k);
  let best = picked[0], bestFitness = fitness(best);
  for (let i = 1; i < picked.length; i++) {
    const f = fitness(picked[i]);
    if (f > bestFitness) { best = picked[i]; bestFitness = f; }
  }
  return best;
}

export function* evolve<T>(problem: GaProblem<T>, seed: number, options: Partial<GaOptions> = {}): Generator<Generation<T>> {
  const { populationSize, generations, mutationRate, elite, k } = { ...TUNED, ...options };
  const r = new PyRandom(seed);
  const cache = new Map<T, number>();
  const fitness = (x: T): number => {
    let f = cache.get(x);
    if (f === undefined) { f = problem.fitness(x); cache.set(x, f); }
    return f;
  };
  let population = Array.from({ length: populationSize }, () => problem.randomIndividual(r));

  for (let generation = 0; generation < generations; generation++) {
    const scored = population.map((x, i) => ({ x, f: fitness(x), i })).sort((a, b) => b.f - a.f || a.i - b.i).map((s) => s.x);
    const solved = problem.solvedAt !== undefined && fitness(scored[0]) >= problem.solvedAt;
    yield { generation, population: scored, fitness: scored.map(fitness), solved };
    if (solved) return;

    const next = scored.slice(0, elite);
    while (next.length < populationSize) {
      const mother = select(r, scored, fitness, k);
      const father = select(r, scored, fitness, k);
      const [left, right] = problem.crossover(r, mother, father);
      next.push(problem.mutate(r, left, mutationRate));
      if (next.length < populationSize) next.push(problem.mutate(r, right, mutationRate));
    }
    population = next;
    if (cache.size > 50 * populationSize) {
      const keep = new Set(population);
      for (const key of cache.keys()) if (!keep.has(key)) cache.delete(key);
    }
  }
}

export const GENES = 'abcdefghijklmnopqrstuvwxyz ';
export const TARGET = 'the university of sofia';

export function onePoint(r: PyRandom, mother: string, father: string): [string, string] {
  const i = r.randrange(mother.length);
  return [mother.slice(0, i) + father.slice(i), father.slice(0, i) + mother.slice(i)];
}

export function twoPoint(r: PyRandom, mother: string, father: string): [string, string] {
  const i = r.randrange(mother.length);
  const j = r.randrange(i, mother.length);
  return [mother.slice(0, i) + father.slice(i, j) + mother.slice(j), father.slice(0, i) + mother.slice(i, j) + father.slice(j)];
}

export function mutateString(r: PyRandom, s: string, rate: number, genes: string = GENES): string {
  let out = '';
  for (const c of s) out += r.random() > rate ? c : r.choice(genes);
  return out;
}

export const matches = (s: string, target: string = TARGET): number => {
  let m = 0;
  for (let i = 0; i < target.length; i++) if (s[i] === target[i]) m++;
  return m;
};

export function stringProblem(target: string = TARGET, graded: boolean = true): GaProblem<string> {
  return {
    randomIndividual: (r) => r.choices(GENES, target.length).join(''),
    fitness: graded ? (s) => matches(s, target) : (s) => (s === target ? target.length : 0),
    crossover: onePoint,
    mutate: (r, s, rate) => mutateString(r, s, rate),
    solvedAt: target.length,
  };
}

export function nonAttacking(rows: readonly number[]): number {
  const n = rows.length;
  let clashes = 0;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (rows[a] === rows[b] || b - a === Math.abs(rows[a] - rows[b])) clashes++;
  return (n * (n - 1)) / 2 - clashes;
}

export function queensProblem(n: number = 8): GaProblem<number[]> {
  return {
    randomIndividual: (r) => Array.from({ length: n }, () => r.randrange(n)),
    fitness: nonAttacking,
    crossover: (r, mother, father) => {
      const i = r.randrange(1, n);
      return [[...mother.slice(0, i), ...father.slice(i)], [...father.slice(0, i), ...mother.slice(i)]];
    },
    mutate: (r, rows, rate) => rows.map((row) => (r.random() < rate ? r.randrange(n) : row)),
    solvedAt: (n * (n - 1)) / 2,
  };
}

export function diversity(population: readonly string[]): number {
  const n = population.length, len = population[0].length;
  if (n < 2) return 0;
  let total = 0;
  for (let p = 0; p < len; p++) {
    const counts = new Map<string, number>();
    for (const s of population) counts.set(s[p], (counts.get(s[p]) ?? 0) + 1);
    let same = 0;
    for (const c of counts.values()) same += c * (c - 1);
    total += 1 - same / (n * (n - 1));
  }
  return total;
}

export const fitsSchema = (s: string, schema: string): boolean => [...schema].every((c, i) => c === '*' || s[i] === c);

export function rouletteShares(fitness: readonly number[]): number[] {
  const total = fitness.reduce((a, b) => a + b, 0);
  return fitness.map((f) => f / total);
}

export function rankShares(n: number): number[] {
  return Array.from({ length: n }, (_, i) => (2 * (n - i)) / (n * (n + 1)));
}

function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
  return c;
}

export function tournamentShares(n: number, k: number): number[] {
  const all = choose(n, k);
  return Array.from({ length: n }, (_, i) => choose(n - 1 - i, k - 1) / all);
}

export interface PmxStep {
  child: (number | null)[];
  position: number | null;
  chain: number[];
  note: 'segment' | 'copy' | 'map' | 'done';
}

export function* pmxChild(primary: readonly number[], secondary: readonly number[], i: number, j: number): Generator<PmxStep> {
  const n = primary.length;
  const child: (number | null)[] = Array(n).fill(null);
  for (let p = i; p < j; p++) child[p] = primary[p];
  yield { child: [...child], position: null, chain: [], note: 'segment' };
  const taken = new Set(primary.slice(i, j));
  for (const pos of [...Array(i).keys(), ...Array.from({ length: n - j }, (_, q) => j + q)]) {
    let value = secondary[pos];
    const chain = [value];
    while (taken.has(value)) {
      value = secondary[primary.indexOf(value)];
      chain.push(value);
    }
    child[pos] = value;
    yield { child: [...child], position: pos, chain, note: chain.length > 1 ? 'map' : 'copy' };
  }
  yield { child: [...child], position: null, chain: [], note: 'done' };
}

export function pmx(primary: readonly number[], secondary: readonly number[], i: number, j: number): number[] {
  let last: PmxStep | undefined;
  for (const s of pmxChild(primary, secondary, i, j)) last = s;
  return last!.child as number[];
}

export function cycles(mother: readonly number[], father: readonly number[]): number[][] {
  const at = new Map(mother.map((v, i) => [v, i]));
  const seen = Array(mother.length).fill(false);
  const out: number[][] = [];
  for (let start = 0; start < mother.length; start++) {
    if (seen[start]) continue;
    const positions: number[] = [];
    let index = start;
    while (!seen[index]) {
      seen[index] = true;
      positions.push(index);
      index = at.get(father[index])!;
    }
    out.push(positions);
  }
  return out;
}

export function cycleCrossover(mother: readonly number[], father: readonly number[]): [number[], number[]] {
  const a = [...mother], b = [...father];
  cycles(mother, father).forEach((positions, c) => {
    if (c % 2 === 1) for (const p of positions) { a[p] = father[p]; b[p] = mother[p]; }
  });
  return [a, b];
}
