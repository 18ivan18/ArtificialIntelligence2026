/* Trees on two numeric features (for drawing decision regions), χ² pruning, AdaBoost with stumps,
   and the majority-vote arithmetic. The tree follows scikit-learn's DecisionTreeClassifier (midpoint
   thresholds, split while impure, majority leaves); dtree.test.ts compares leaves and accuracies
   with it at every depth. Pruning and AdaBoost follow the README's formulas and pseudocode. */

export type Point = [x: number, y: number, label: 0 | 1];
export type Criterion = 'entropy' | 'gini';

/** Why the builder made a leaf: a pure set, or one of the README's pre-pruning limits. */
export type StopReason = 'pure' | 'depth' | 'minSplit' | 'minGain' | 'noSplit' | 'pruned';

export type CartNode =
  | { leaf: true; label: 0 | 1; counts: [number, number]; stop?: StopReason }
  | { leaf: false; feature: 0 | 1; threshold: number; counts: [number, number]; left: CartNode; right: CartNode };

const impurity = (c0: number, c1: number, criterion: Criterion) => {
  const n = c0 + c1;
  if (!n) return 0;
  const p = c0 / n, q = c1 / n;
  if (criterion === 'gini') return 1 - p * p - q * q;
  return (p ? -p * Math.log2(p) : 0) + (q ? -q * Math.log2(q) : 0);
};
const countsOf = (pts: Point[]): [number, number] => [pts.filter((p) => p[2] === 0).length, pts.filter((p) => p[2] === 1).length];
const majority = (c: [number, number]): 0 | 1 => (c[1] > c[0] ? 1 : 0); // ties to class 0, like argmax

/** Pre-pruning limits: maximum depth N, minimum examples K to split a node, minimum information gain G. */
export interface Limits {
  maxDepth?: number;
  minSplit?: number;
  minGain?: number;
  /** Compare G with the gain times the node's share of all examples (scikit-learn's min_impurity_decrease)
      instead of the plain gain, so that a near-pure split of three points no longer looks valuable. */
  weightGain?: boolean;
}

export function growTree(pts: Point[], maxDepth: number, criterion: Criterion = 'entropy'): CartNode {
  return growLimited(pts, { maxDepth }, criterion);
}

export function growLimited(pts: Point[], limits: Limits, criterion: Criterion = 'entropy', depth = 0, total = pts.length): CartNode {
  const counts = countsOf(pts);
  const leaf = (stop: StopReason): CartNode => ({ leaf: true, label: majority(counts), counts, stop });
  if (counts[0] === 0 || counts[1] === 0) return leaf('pure');
  if (depth >= (limits.maxDepth ?? Infinity)) return leaf('depth');
  if (pts.length < (limits.minSplit ?? 2)) return leaf('minSplit');
  let best: { feature: 0 | 1; threshold: number; score: number } | null = null;
  for (const feature of [0, 1] as const) {
    const sorted = [...pts].sort((a, b) => a[feature] - b[feature]);
    let l0 = 0, l1 = 0;
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i][2] === 0) l0++; else l1++;
      const a = sorted[i][feature], b = sorted[i + 1][feature];
      if (a === b) continue;
      const nl = i + 1, nr = sorted.length - nl;
      // Weighted child impurity: smaller is better.
      const score = (nl * impurity(l0, l1, criterion) + nr * impurity(counts[0] - l0, counts[1] - l1, criterion)) / sorted.length;
      if (!best || score < best.score - 1e-12) best = { feature, threshold: a / 2 + b / 2, score };
    }
  }
  if (!best) return leaf('noSplit');
  const gain = impurity(counts[0], counts[1], criterion) - best.score;
  if ((limits.weightGain ? (gain * pts.length) / total : gain) < (limits.minGain ?? 0) - 1e-12) return leaf('minGain');
  const left = pts.filter((p) => p[best!.feature] <= best!.threshold), right = pts.filter((p) => p[best!.feature] > best!.threshold);
  return {
    leaf: false, feature: best.feature, threshold: best.threshold, counts,
    left: growLimited(left, limits, criterion, depth + 1, total), right: growLimited(right, limits, criterion, depth + 1, total),
  };
}

export function predict(node: CartNode, x: number, y: number): 0 | 1 {
  while (!node.leaf) node = (node.feature === 0 ? x : y) <= node.threshold ? node.left : node.right;
  return node.label;
}

export const accuracy = (node: CartNode, pts: Point[]) => pts.filter((p) => predict(node, p[0], p[1]) === p[2]).length / pts.length;
export const leaves = (node: CartNode): number => (node.leaf ? 1 : leaves(node.left) + leaves(node.right));
export const depthOf = (node: CartNode): number => (node.leaf ? 0 : 1 + Math.max(depthOf(node.left), depthOf(node.right)));

/** The leaves as rectangles of the unit square, for drawing decision regions. */
export function regions(node: CartNode, box = { x0: 0, x1: 1, y0: 0, y1: 1 }): { x0: number; x1: number; y0: number; y1: number; label: 0 | 1 }[] {
  if (node.leaf) return [{ ...box, label: node.label }];
  const t = Math.min(1, Math.max(0, node.threshold));
  return node.feature === 0
    ? [...regions(node.left, { ...box, x1: t }), ...regions(node.right, { ...box, x0: t })]
    : [...regions(node.left, { ...box, y1: t }), ...regions(node.right, { ...box, y0: t })];
}

/* ---------- χ² pruning (README: Δ against a χ² distribution with d - 1 = 1 degree of freedom) ---------- */

/** Critical values of χ² with one degree of freedom. */
export const CHI2_CRITICAL: [alpha: number, value: number][] = [[0.5, 0.455], [0.25, 1.323], [0.1, 2.706], [0.05, 3.841], [0.01, 6.635], [0.001, 10.828]];

/** Δ = Σ (pₖ - p̂ₖ)²/p̂ₖ + (nₖ - n̂ₖ)²/n̂ₖ for a test whose two branches are leaves. */
export function chi2Delta(node: Extract<CartNode, { leaf: false }>): number {
  const [n, p] = node.counts, total = n + p;
  let delta = 0;
  for (const child of [node.left, node.right]) {
    const [nk, pk] = child.counts, size = nk + pk;
    const pHat = (p * size) / total, nHat = (n * size) / total;
    if (pHat > 0) delta += (pk - pHat) ** 2 / pHat;
    if (nHat > 0) delta += (nk - nHat) ** 2 / nHat;
  }
  return delta;
}

/** Collapse, bottom-up, every test over two leaves whose Δ is below the critical value. */
export function chi2Prune(node: CartNode, critical: number): CartNode {
  if (node.leaf) return node;
  const left = chi2Prune(node.left, critical), right = chi2Prune(node.right, critical);
  const rebuilt = { ...node, left, right };
  if (left.leaf && right.leaf && chi2Delta(rebuilt) < critical) return toLeaf(node);
  return rebuilt;
}

/* ---------- post-pruning step by step: reduced-error and χ² (README) ---------- */

type Inner = Extract<CartNode, { leaf: false }>;
/** A node is addressed by its path from the root: "" is the root, "LR" its left child's right child. */
export const toLeaf = (node: CartNode): CartNode => ({ leaf: true, label: majority(node.counts), counts: node.counts, stop: 'pruned' });

export function nodeAt(node: CartNode, path: string): CartNode {
  for (const c of path) node = (node as Inner)[c === 'L' ? 'left' : 'right'];
  return node;
}

function setAt(node: CartNode, path: string, sub: CartNode): CartNode {
  if (!path) return sub;
  const n = node as Inner;
  return path[0] === 'L' ? { ...n, left: setAt(n.left, path.slice(1), sub) } : { ...n, right: setAt(n.right, path.slice(1), sub) };
}

/** The rectangle of the unit square that reaches the node at `path`. */
export function boxAt(node: CartNode, path: string) {
  const box = { x0: 0, x1: 1, y0: 0, y1: 1 };
  for (const c of path) {
    const n = node as Inner, t = Math.min(1, Math.max(0, n.threshold));
    if (n.feature === 0) { if (c === 'L') box.x1 = t; else box.x0 = t; } else if (c === 'L') box.y1 = t; else box.y0 = t;
    node = c === 'L' ? n.left : n.right;
  }
  return box;
}

/** The points that reach the node at `path` (the tests above it never change while pruning). */
export function reaching(node: CartNode, path: string, pts: Point[]): Point[] {
  let out = pts;
  for (const c of path) {
    const n = node as Inner;
    out = out.filter((p) => (p[n.feature] <= n.threshold) === (c === 'L'));
    node = c === 'L' ? n.left : n.right;
  }
  return out;
}

export interface PruneStep<D> {
  path: string;
  collapse: boolean;
  detail: D;
  /** The whole tree before and after this decision. */
  before: CartNode;
  after: CartNode;
}

/** Visit the tests bottom-up (children before parents), let `decide` judge each, record every decision. */
function pruneBottomUp<D>(root: CartNode, decide: (node: Inner, path: string) => { collapse: boolean; detail: D } | null) {
  let tree = root;
  const steps: PruneStep<D>[] = [];
  const visit = (node: CartNode, path: string): CartNode => {
    if (node.leaf) return node;
    const rebuilt: Inner = { ...node, left: visit(node.left, path + 'L'), right: visit(node.right, path + 'R') };
    const d = decide(rebuilt, path);
    if (!d) return rebuilt;
    const result = d.collapse ? toLeaf(rebuilt) : rebuilt;
    const before = tree;
    tree = setAt(tree, path, result);
    steps.push({ path, collapse: d.collapse, detail: d.detail, before, after: tree });
    return result;
  };
  visit(root, '');
  return { tree, steps };
}

export interface ReducedErrorDetail { reached: number; subtreeCorrect: number; leafCorrect: number; leafLabel: 0 | 1 }

/** Reduced-error pruning: collapse a test when a leaf does no worse on the validation points that reach it.
    One bottom-up pass is enough: a kept test's subtree never changes afterwards, so a second pass would
    judge it the same way. */
export function reducedErrorPrune(root: CartNode, validation: Point[]) {
  return pruneBottomUp<ReducedErrorDetail>(root, (node, path) => {
    const here = reaching(root, path, validation);
    const leafLabel = majority(node.counts);
    const subtreeCorrect = here.filter((p) => predict(node, p[0], p[1]) === p[2]).length;
    const leafCorrect = here.filter((p) => p[2] === leafLabel).length;
    return { collapse: leafCorrect >= subtreeCorrect, detail: { reached: here.length, subtreeCorrect, leafCorrect, leafLabel } };
  });
}

export interface Chi2Detail { delta: number; critical: number; branches: { counts: [number, number]; expected: [number, number] }[] }

/** χ² pruning as a trace: only tests whose two branches are leaves are judged. Same result as chi2Prune. */
export function chi2Trace(root: CartNode, critical: number) {
  return pruneBottomUp<Chi2Detail>(root, (node) => {
    if (!node.left.leaf || !node.right.leaf) return null;
    const total = node.counts[0] + node.counts[1];
    const branches = [node.left, node.right].map((c) => {
      const size = c.counts[0] + c.counts[1];
      return { counts: c.counts, expected: [(node.counts[0] * size) / total, (node.counts[1] * size) / total] as [number, number] };
    });
    const delta = chi2Delta(node);
    return { collapse: delta < critical, detail: { delta, critical, branches } };
  });
}

/* ---------- minimal cost-complexity pruning: R_α(T) = R(T) + α·|leaves(T)| ---------- */

/** R(t) of a node turned into a leaf, as a share of all N training examples: its training errors
    (the README's version), or its entropy weighted by size (scikit-learn's ccp_alpha). */
export type CostMeasure = 'error' | 'impurity';
const nodeCost = (counts: [number, number], N: number, measure: CostMeasure) =>
  measure === 'error' ? Math.min(counts[0], counts[1]) / N : ((counts[0] + counts[1]) / N) * impurity(counts[0], counts[1], 'entropy');
const subtreeCost = (node: CartNode, N: number, measure: CostMeasure): number =>
  node.leaf ? nodeCost(node.counts, N, measure) : subtreeCost(node.left, N, measure) + subtreeCost(node.right, N, measure);

export interface WeakLink { path: string; g: number }

/** g(t) = (R(t) - R(T_t)) / (|leaves(T_t)| - 1) for every test: the α at which collapsing t starts to pay. */
export function weakLinks(root: CartNode, N: number, measure: CostMeasure): WeakLink[] {
  const out: WeakLink[] = [];
  const visit = (node: CartNode, path: string) => {
    if (node.leaf) return;
    out.push({ path, g: (nodeCost(node.counts, N, measure) - subtreeCost(node, N, measure)) / (leaves(node) - 1) });
    visit(node.left, path + 'L');
    visit(node.right, path + 'R');
  };
  visit(root, '');
  return out;
}

export interface CcpStage { alpha: number; tree: CartNode; cost: number; cut: string[] }

/** The nested sequence: repeatedly collapse the weakest link(s), from the full tree down to the root. */
export function ccpPath(root: CartNode, N: number, measure: CostMeasure = 'error'): CcpStage[] {
  const out: CcpStage[] = [{ alpha: 0, tree: root, cost: subtreeCost(root, N, measure), cut: [] }];
  let tree = root;
  while (!tree.leaf) {
    const links = weakLinks(tree, N, measure);
    const g = Math.min(...links.map((l) => l.g));
    // collapse every link that ties for weakest, outermost first (an ancestor's collapse covers its descendants)
    const cut = links.filter((l) => l.g <= g + 1e-12).map((l) => l.path).filter((p, _, all) => !all.some((q) => q !== p && p.startsWith(q)));
    for (const path of cut) tree = setAt(tree, path, toLeaf(nodeAt(tree, path)));
    out.push({ alpha: Math.max(g, out.at(-1)!.alpha), tree, cost: subtreeCost(tree, N, measure), cut });
  }
  return out;
}

/** The tree of the sequence for a given α: the last stage whose α does not exceed it. */
export const pruneAtAlpha = (path: CcpStage[], alpha: number) => [...path].reverse().find((s) => s.alpha <= alpha + 1e-12)!.tree;

/** k-fold cross-validated accuracy of any way of building a tree (folds: example i goes to fold i mod k). */
export function crossValidate(pts: Point[], build: (train: Point[]) => CartNode, k = 5): number {
  let total = 0;
  for (let f = 0; f < k; f++) total += accuracy(build(pts.filter((_, i) => i % k !== f)), pts.filter((_, i) => i % k === f)) / k;
  return total;
}

/** k-fold cross-validated accuracy of cost-complexity pruning at each α (folds: example i goes to fold i mod k). */
export function ccpCrossValidate(pts: Point[], alphas: number[], k = 5, measure: CostMeasure = 'error'): number[] {
  const scores = alphas.map(() => 0);
  for (let f = 0; f < k; f++) {
    const train = pts.filter((_, i) => i % k !== f), held = pts.filter((_, i) => i % k === f);
    const path = ccpPath(growTree(train, Infinity), train.length, measure);
    alphas.forEach((a, i) => { scores[i] += accuracy(pruneAtAlpha(path, a), held) / k; });
  }
  return scores;
}

/* ---------- AdaBoost with decision stumps (the README's pseudocode) ---------- */

export interface Stump {
  feature: 0 | 1;
  threshold: number;
  /** The class predicted on the `<= threshold` side. */
  below: 0 | 1;
}

const stumpPredict = (s: Stump, p: Point) => ((p[s.feature] <= s.threshold) === (s.below === 1) ? 1 : 0);

/** The stump with the smallest weighted error. */
export function bestStump(pts: Point[], w: number[]): { stump: Stump; error: number } {
  let best: { stump: Stump; error: number } | null = null;
  for (const feature of [0, 1] as const) {
    const values = [...new Set(pts.map((p) => p[feature]))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < values.length; i++) {
      const threshold = values[i] / 2 + values[i + 1] / 2;
      for (const below of [0, 1] as const) {
        const stump = { feature, threshold, below };
        const error = pts.reduce((s, p, j) => s + (stumpPredict(stump, p) === p[2] ? 0 : w[j]), 0);
        if (!best || error < best.error - 1e-12) best = { stump, error };
      }
    }
  }
  return best!;
}

export interface BoostRound {
  stump: Stump;
  error: number;
  /** The stump's vote, z = ½ log((1 - error) / error). */
  z: number;
  /** Example weights this stump was trained on, and after the update. */
  weightsBefore: number[];
  weightsAfter: number[];
}

export function adaboost(pts: Point[], rounds: number): BoostRound[] {
  let w = pts.map(() => 1 / pts.length);
  const out: BoostRound[] = [];
  for (let k = 0; k < rounds; k++) {
    const { stump, error } = bestStump(pts, w);
    if (error > 0.5 || error <= 1e-12) break; // worse than chance, or perfect: nothing left to boost
    const next = pts.map((p, j) => (stumpPredict(stump, p) === p[2] ? w[j] * (error / (1 - error)) : w[j]));
    const total = next.reduce((a, b) => a + b, 0);
    const normalised = next.map((v) => v / total);
    out.push({ stump, error, z: 0.5 * Math.log((1 - error) / error), weightsBefore: w, weightsAfter: normalised });
    w = normalised;
  }
  return out;
}

/** The weighted-majority vote of the first `k` rounds. */
export function boostPredict(rounds: BoostRound[], k: number, x: number, y: number): 0 | 1 {
  let score = 0;
  for (const r of rounds.slice(0, k)) score += r.z * (stumpPredict(r.stump, [x, y, 0]) === 1 ? 1 : -1);
  return score > 0 ? 1 : 0;
}

/* ---------- majority vote of K independent classifiers ---------- */

const choose = (n: number, k: number) => {
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return c;
};

/** Probability that a majority of K independent classifiers, each right with probability p, is right. */
export function majorityCorrect(K: number, p: number): number {
  let s = 0;
  for (let i = Math.floor(K / 2) + 1; i <= K; i++) s += choose(K, i) * p ** i * (1 - p) ** (K - i);
  return s;
}
