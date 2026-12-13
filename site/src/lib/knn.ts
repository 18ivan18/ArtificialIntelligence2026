/* k-nearest neighbours for the week 7 page: Minkowski distances, standardisation, the vote,
   stratified folds, the classification metrics, kNN regression, and a kd-tree that mirrors the
   notebook's KDTree (widest-spread axis, median split, near side first, pruning with <=).
   knn.test.ts checks all of it against scikit-learn and the notebook (scripts/knn_reference.py). */

export type Vec = number[];
/** A neighbour: its distance to the query and its index in the training data. */
export type Neighbour = [distance: number, index: number];

export function minkowski(a: Vec, b: Vec, p: number): number {
  if (p === Infinity) {
    let m = 0;
    for (let j = 0; j < a.length; j++) m = Math.max(m, Math.abs(a[j] - b[j]));
    return m;
  }
  let s = 0;
  for (let j = 0; j < a.length; j++) s += Math.abs(a[j] - b[j]) ** p;
  return s ** (1 / p);
}

/** Per-feature mean and standard deviation (population, like StandardScaler), from the rows given. */
export function fitScaler(rows: Vec[]) {
  const n = rows[0].length, m = rows.length;
  const mean = Array.from({ length: n }, (_, j) => rows.reduce((s, r) => s + r[j], 0) / m);
  const sd = Array.from({ length: n }, (_, j) => Math.sqrt(rows.reduce((s, r) => s + (r[j] - mean[j]) ** 2, 0) / m) || 1);
  return { mean, sd, apply: (r: Vec) => r.map((v, j) => (v - mean[j]) / sd[j]) };
}

const byDistanceThenIndex = (a: Neighbour, b: Neighbour) => a[0] - b[0] || a[1] - b[1];

/** The k nearest rows to q, nearest first; equal distances in index order. */
export function nearest(rows: Vec[], q: Vec, k: number, p = 2): Neighbour[] {
  return rows.map((r, i): Neighbour => [minkowski(r, q, p), i]).sort(byDistanceThenIndex).slice(0, k);
}

export interface VoteOptions {
  p?: number;
  /** weight each neighbour by 1/distance instead of 1 */
  weighted?: boolean;
  /** a tied vote: the tied class with the nearest member (the homework's rule), or the smallest label (scikit-learn's) */
  tie?: 'nearest' | 'smallest';
}

/** Majority (or 1/d-weighted) vote among the k nearest; votes[c] is class c's share. */
export function classify(rows: Vec[], labels: number[], q: Vec, k: number, classes: number, opts: VoteOptions = {}) {
  const near = nearest(rows, q, k, opts.p ?? 2);
  const votes = new Array(classes).fill(0);
  for (const [d, i] of near) votes[labels[i]] += opts.weighted ? 1 / Math.max(d, 1e-9) : 1;
  const total = votes.reduce((a, b) => a + b, 0);
  const top = Math.max(...votes);
  const tied = votes.flatMap((v, c) => (Math.abs(v - top) < 1e-12 ? [c] : []));
  const label = tied.length === 1 || opts.tie === 'smallest' ? tied[0] : labels[near.find(([, i]) => tied.includes(labels[i]))![1]];
  return { label, votes: votes.map((v) => v / total), near };
}

export const accuracy = (truth: number[], predicted: number[]) => truth.filter((t, i) => t === predicted[i]).length / truth.length;

/** Train on `train`, predict `test`, standardising with the training rows only (as a pipeline would). */
export function fitPredict(trainX: Vec[], trainY: number[], testX: Vec[], k: number, classes: number, opts: VoteOptions & { scale?: boolean } = {}) {
  const scaler = opts.scale === false ? null : fitScaler(trainX);
  const A = scaler ? trainX.map(scaler.apply) : trainX, B = scaler ? testX.map(scaler.apply) : testX;
  return B.map((q) => classify(A, trainY, q, k, classes, opts));
}

/** Seeded generator (mulberry32). */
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

function shuffled<T>(xs: T[], random: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The fold each example is tested in. Stratified: each class shuffled and dealt round-robin over the
    folds, so every fold keeps the class proportions; plain: the shuffled examples cut into blocks. */
export function assignFolds(labels: number[], k: number, seed: number, stratified: boolean): number[] {
  const random = rng(seed), fold = new Array(labels.length).fill(0);
  if (!stratified) {
    shuffled(labels.map((_, i) => i), random).forEach((i, pos) => { fold[i] = Math.floor((pos * k) / labels.length); });
    return fold;
  }
  let next = 0;
  for (const c of [...new Set(labels)].sort((a, b) => a - b)) {
    for (const i of shuffled(labels.flatMap((l, j) => (l === c ? [j] : [])), random)) fold[i] = next++ % k;
  }
  return fold;
}

/* ---------- metrics for two classes, positive = 1 ---------- */

export function confusion(truth: number[], predicted: number[]) {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  truth.forEach((t, i) => {
    if (predicted[i] === 1) t === 1 ? tp++ : fp++;
    else t === 1 ? fn++ : tn++;
  });
  const precision = tp + fp ? tp / (tp + fp) : 0, recall = tp + fn ? tp / (tp + fn) : 0;
  const fBeta = (beta: number) => (precision + recall ? ((beta * beta + 1) * precision * recall) / (beta * beta * precision + recall) : 0);
  return { tp, fp, tn, fn, accuracy: (tp + tn) / truth.length, precision, recall, f1: fBeta(1), fBeta };
}

/* ---------- global and local regression ---------- */

/** The least-squares line (week 6's closed form). */
export function fitLine(xs: number[], ys: number[]) {
  const n = xs.length, sx = xs.reduce((a, b) => a + b, 0), sy = ys.reduce((a, b) => a + b, 0);
  const sxy = xs.reduce((s, x, i) => s + x * ys[i], 0), sxx = xs.reduce((s, x) => s + x * x, 0);
  const w1 = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  return { w0: (sy - w1 * sx) / n, w1 };
}

/** kNN regression in one dimension: the mean of the k nearest targets, and which they were. */
export function knnRegress(xs: number[], ys: number[], x: number, k: number) {
  const near = nearest(xs.map((v) => [v]), [x], k, 1);
  return { value: near.reduce((s, [, i]) => s + ys[i], 0) / near.length, near };
}

/* ---------- the kd-tree ---------- */

export type KdEvent =
  | { kind: 'visit'; node: number; point: number; distance: number; worst: number; best: Neighbour[] }
  | { kind: 'descend'; node: number; side: 'left' | 'right'; diff: number }
  | { kind: 'cross'; node: number; side: 'left' | 'right'; diff: number; worst: number }
  | { kind: 'prune'; node: number; side: 'left' | 'right'; diff: number; worst: number };

export class KdTree {
  readonly point: number[] = [];
  readonly axis: number[] = [];
  readonly left: number[] = [];
  readonly right: number[] = [];
  /** the order nodes were created in, with the box of the region each one splits */
  readonly built: { node: number; box: [lo: Vec, hi: Vec] }[] = [];
  readonly root: number;
  computed = 0;

  constructor(readonly X: Vec[], readonly p = 2) {
    const n = X[0]?.length ?? 0;
    this.root = this.build(X.map((_, i) => i), [new Array(n).fill(-Infinity), new Array(n).fill(Infinity)]);
  }

  private build(idx: number[], box: [Vec, Vec]): number {
    if (!idx.length) return -1;
    const n = this.X[0].length;
    let axis = 0, widest = -1;
    for (let a = 0; a < n; a++) {
      let lo = Infinity, hi = -Infinity;
      for (const i of idx) { lo = Math.min(lo, this.X[i][a]); hi = Math.max(hi, this.X[i][a]); }
      if (hi - lo > widest) { widest = hi - lo; axis = a; } // the first widest, like argmax
    }
    const sorted = [...idx].sort((a, b) => this.X[a][axis] - this.X[b][axis]); // stable, like argsort(kind="stable")
    const mid = Math.floor(sorted.length / 2);
    const node = this.point.length;
    this.point.push(sorted[mid]); this.axis.push(axis); this.left.push(-1); this.right.push(-1);
    this.built.push({ node, box: [[...box[0]], [...box[1]]] });
    const v = this.X[sorted[mid]][axis];
    const leftBox: [Vec, Vec] = [[...box[0]], box[1].map((h, j) => (j === axis ? v : h))];
    const rightBox: [Vec, Vec] = [box[0].map((l, j) => (j === axis ? v : l)), [...box[1]]];
    this.left[node] = this.build(sorted.slice(0, mid), leftBox);
    this.right[node] = this.build(sorted.slice(mid + 1), rightBox);
    return node;
  }

  /** The k nearest points to q, nearest first; `events` (if given) records the search step by step. */
  query(q: Vec, k: number, events?: KdEvent[]): Neighbour[] {
    this.computed = 0;
    const best: Neighbour[] = []; // kept sorted, so the worst is last
    const insert = (nb: Neighbour) => {
      let i = best.length;
      while (i > 0 && byDistanceThenIndex(best[i - 1], nb) > 0) i--;
      best.splice(i, 0, nb);
      if (best.length > k) best.pop();
    };
    const search = (node: number) => {
      if (node < 0) return;
      const i = this.point[node], a = this.axis[node];
      const d = minkowski(this.X[i], q, this.p);
      this.computed++;
      insert([d, i]);
      events?.push({ kind: 'visit', node, point: i, distance: d, worst: best.length < k ? Infinity : best[best.length - 1][0], best: best.map((b) => [...b] as Neighbour) });
      const diff = q[a] - this.X[i][a];
      const nearSide = diff <= 0 ? 'left' : 'right', farSide = diff <= 0 ? 'right' : 'left';
      const near = this[nearSide][node], far = this[farSide][node];
      if (near >= 0) events?.push({ kind: 'descend', node, side: nearSide, diff });
      search(near);
      if (far < 0) return;
      const worst = best[best.length - 1][0];
      if (best.length < k || Math.abs(diff) <= worst) {
        events?.push({ kind: 'cross', node, side: farSide, diff, worst });
        search(far);
      } else {
        events?.push({ kind: 'prune', node, side: farSide, diff, worst });
      }
    };
    search(this.root);
    return best;
  }

  /** every point index in the subtree under node */
  subtree(node: number): number[] {
    return node < 0 ? [] : [this.point[node], ...this.subtree(this.left[node]), ...this.subtree(this.right[node])];
  }
}
