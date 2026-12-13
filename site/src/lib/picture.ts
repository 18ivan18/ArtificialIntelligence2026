import { PyRandom } from './pyrandom';

export type PictureCrossover = 'uniform' | 'block' | 'none';
export type PictureMutation = 'reset' | 'gaussian';

export interface PictureOptions {
  w: number;
  h: number;
  target: ArrayLike<number>;
  crossover: PictureCrossover;
  mutation: PictureMutation;
  mutationRate: number;
  populationSize?: number;
  elite?: number;
  k?: number;
  sigma?: number;
  seed?: number;
}

export class PictureGa {
  readonly generationRmse: number[] = [];
  generation = 0;
  best: Uint8Array;
  private population: Uint8Array[];
  private fitness: Float64Array;
  private readonly r: PyRandom;
  private readonly target: Uint8Array;
  private readonly size: number;
  private readonly o: Required<Omit<PictureOptions, 'target'>>;

  constructor(options: PictureOptions) {
    this.o = { populationSize: 200, elite: 5, k: 3, sigma: 12, seed: 0, ...options };
    this.r = new PyRandom(this.o.seed);
    this.target = Uint8Array.from(options.target);
    this.size = this.target.length;
    this.population = Array.from({ length: this.o.populationSize }, () => {
      const x = new Uint8Array(this.size);
      for (let i = 0; i < this.size; i++) x[i] = this.r.getrandbits(8);
      return x;
    });
    this.fitness = Float64Array.from(this.population, (x) => this.score(x));
    this.best = this.sortPopulation();
  }

  private score(x: Uint8Array): number {
    let s = 0;
    for (let i = 0; i < this.size; i++) { const d = x[i] - this.target[i]; s += d * d; }
    return s;
  }

  private sortPopulation(): Uint8Array {
    const order = Array.from(this.population.keys()).sort((a, b) => this.fitness[a] - this.fitness[b] || a - b);
    this.population = order.map((i) => this.population[i]);
    this.fitness = Float64Array.from(order, (i) => this.fitness[i]);
    this.generationRmse.push(Math.sqrt(this.fitness[0] / this.size));
    return this.population[0];
  }

  private select(): Uint8Array {
    const n = this.o.populationSize;
    let best = this.r.randbelow(n);
    for (let t = 1; t < this.o.k; t++) best = Math.min(best, this.r.randbelow(n));
    return this.population[best];
  }

  private cross(m: Uint8Array, f: Uint8Array): [Uint8Array, Uint8Array] {
    const a = m.slice(), b = f.slice();
    if (this.o.crossover === 'uniform') {
      let bits = 0;
      for (let i = 0; i < this.size; i++) {
        if (i % 32 === 0) bits = this.r.getrandbits(32);
        if (bits & 1) { a[i] = f[i]; b[i] = m[i]; }
        bits >>>= 1;
      }
    } else if (this.o.crossover === 'block') {
      const { w, h } = this.o;
      const ys = [this.r.randbelow(h + 1), this.r.randbelow(h + 1)].sort((p, q) => p - q);
      const xs = [this.r.randbelow(w + 1), this.r.randbelow(w + 1)].sort((p, q) => p - q);
      for (let y = ys[0]; y < ys[1]; y++) for (let x = xs[0]; x < xs[1]; x++) for (let c = 0; c < 3; c++) {
        const i = (y * w + x) * 3 + c;
        a[i] = f[i]; b[i] = m[i];
      }
    }
    return [a, b];
  }

  private mutate(x: Uint8Array): void {
    const rate = this.o.mutationRate;
    if (rate <= 0) return;
    const logKeep = Math.log(1 - rate);
    for (let i = Math.floor(Math.log(1 - this.r.random()) / logKeep); i < this.size; i += 1 + Math.floor(Math.log(1 - this.r.random()) / logKeep)) {
      if (this.o.mutation === 'reset') x[i] = this.r.getrandbits(8);
      else {
        const u = 1 - this.r.random(), v = this.r.random();
        const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
        x[i] = Math.max(0, Math.min(255, Math.round(x[i] + z * this.o.sigma)));
      }
    }
  }

  step(): void {
    const next: Uint8Array[] = this.population.slice(0, this.o.elite);
    const nextFitness: number[] = Array.from(this.fitness.slice(0, this.o.elite));
    while (next.length < this.o.populationSize) {
      for (const child of this.cross(this.select(), this.select())) {
        if (next.length >= this.o.populationSize) break;
        this.mutate(child);
        next.push(child);
        nextFitness.push(this.score(child));
      }
    }
    this.population = next;
    this.fitness = Float64Array.from(nextFitness);
    this.generation++;
    this.best = this.sortPopulation();
  }

  get rmse(): number {
    return this.generationRmse[this.generationRmse.length - 1];
  }
}
