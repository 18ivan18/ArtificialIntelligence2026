/* Week 9: ID3 on categorical data, as in 09_decision_trees.ipynb (entropy, information_gain,
   build_tree), plus the measures the README discusses. dtree.test.ts checks it against the notebook. */

export type Row = Record<string, string>;
export type Tree = string | { attribute: string; branches: [value: string, subtree: Tree][] };

/** Entropy of a list of labels, in bits (the notebook's entropy). */
export function entropy(labels: string[]): number {
  if (!labels.length) return 0;
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  let h = 0;
  for (const n of counts.values()) h -= (n / labels.length) * Math.log2(n / labels.length);
  return h;
}

/** Gini impurity: 1 - Σ pᵢ². */
export function gini(labels: string[]): number {
  if (!labels.length) return 0;
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  let s = 0;
  for (const n of counts.values()) s += (n / labels.length) ** 2;
  return 1 - s;
}

/** B(q): entropy of a Boolean variable that is true with probability q. */
export const binaryEntropy = (q: number) => (q <= 0 || q >= 1 ? 0 : -(q * Math.log2(q) + (1 - q) * Math.log2(1 - q)));

/** Rows grouped by an attribute, values in sorted order (as pandas groupby does). */
export function groupBy(rows: Row[], attribute: string): [string, Row[]][] {
  const m = new Map<string, Row[]>();
  for (const r of rows) m.set(r[attribute], [...(m.get(r[attribute]) ?? []), r]);
  return [...m.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

export interface SplitInfo {
  attribute: string;
  gain: number;
  /** Gain divided by the entropy of the split itself (C4.5's gain ratio). */
  gainRatio: number;
  remainder: number;
  branches: { value: string; count: number; labels: Record<string, number>; entropy: number }[];
}

export function split(rows: Row[], attribute: string, target: string): SplitInfo {
  const groups = groupBy(rows, attribute);
  const branches = groups.map(([value, sub]) => {
    const labels: Record<string, number> = {};
    for (const r of sub) labels[r[target]] = (labels[r[target]] ?? 0) + 1;
    return { value, count: sub.length, labels, entropy: entropy(sub.map((r) => r[target])) };
  });
  const remainder = branches.reduce((s, b) => s + (b.count / rows.length) * b.entropy, 0);
  const gain = entropy(rows.map((r) => r[target])) - remainder;
  const splitEntropy = entropy(rows.map((r) => r[attribute]));
  return { attribute, gain, gainRatio: splitEntropy ? gain / splitEntropy : 0, remainder, branches };
}

/** The most common label; ties go to the alphabetically first, as pandas' mode()[0] does. */
export function plurality(labels: string[]): string {
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
}

export type Measure = 'gain' | 'gainRatio';

export interface Id3Step {
  kind: 'start' | 'apply' | 'ok' | 'keep';
  message: string;
  /** The tests that lead to the node being built, from the root. */
  path: [attribute: string, value: string][];
  /** Indices (into the full data) of the rows that reach this node. */
  rows: number[];
  /** Candidate splits at this node, best first; absent at leaves. */
  splits?: SplitInfo[];
  chosen?: string;
  /** The tree as built so far; '?' marks subtrees not built yet. */
  tree: Tree;
  leaf?: string;
}

/** build_tree from the notebook, recording a step for every node. */
export function id3(data: Row[], attributes: string[], target: string, measure: Measure = 'gain'): { tree: Tree; steps: Id3Step[] } {
  const steps: Id3Step[] = [];
  const indexOf = new Map(data.map((r, i) => [r, i]));
  let root: Tree = '?';

  // Replace the '?' at `path` in the tree being built with `subtree`.
  const place = (tree: Tree, path: [string, string][], subtree: Tree): Tree => {
    if (!path.length) return subtree;
    if (typeof tree === 'string') return tree;
    return { ...tree, branches: tree.branches.map(([v, t]) => [v, v === path[0][1] ? place(t, path.slice(1), subtree) : t]) };
  };
  const show = (path: [string, string][]) => (path.length ? path.map(([a, v]) => `${a} = ${v}`).join(', ') : 'all days');

  function build(rows: Row[], attrs: string[], path: [string, string][]): Tree {
    const labels = rows.map((r) => r[target]);
    const ids = rows.map((r) => indexOf.get(r)!);
    if (new Set(labels).size === 1) {
      root = place(root, path, labels[0]);
      steps.push({ kind: 'ok', path, rows: ids, tree: root, leaf: labels[0], message: `${show(path)}: all ${rows.length} examples are "${labels[0]}". A pure set: make a leaf.` });
      return labels[0];
    }
    if (!attrs.length) {
      const leaf = plurality(labels);
      root = place(root, path, leaf);
      steps.push({ kind: 'keep', path, rows: ids, tree: root, leaf, message: `${show(path)}: no attributes left, but the labels still disagree. Take the majority, "${leaf}".` });
      return leaf;
    }
    const splits = attrs.map((a) => split(rows, a, target));
    // max() keeps the first of equal values, so ties go to the earlier attribute, as in the notebook.
    let best = splits[0];
    for (const s of splits) if (s[measure] > best[measure]) best = s;
    const ranked = [...splits].sort((a, b) => b[measure] - a[measure]);
    const node: Tree = { attribute: best.attribute, branches: groupBy(rows, best.attribute).map(([v]) => [v, '?']) };
    root = place(root, path, node);
    steps.push({
      kind: 'apply', path, rows: ids, splits: ranked, chosen: best.attribute, tree: root,
      message: `${show(path)}: entropy ${entropy(labels).toFixed(4)} bits. "${best.attribute}" has the highest ${measure === 'gain' ? 'information gain' : 'gain ratio'} (${best[measure].toFixed(4)}), so it becomes the test here.`,
    });
    const rest = attrs.filter((a) => a !== best.attribute);
    for (const [value, sub] of groupBy(rows, best.attribute)) build(sub, rest, [...path, [best.attribute, value]]);
    return node;
  }

  steps.push({ kind: 'start', path: [], rows: data.map((_, i) => i), tree: '?', message: `Start with all ${data.length} examples and every attribute.` });
  build(data, attributes, []);
  return { tree: root, steps }; // root, not build's return value: that node still has '?' children
}

/** Follow a row down the tree; unseen values fall back to `fallback` (the notebook's default). */
export function classify(tree: Tree, row: Row, fallback = 'yes'): { label: string; path: [string, string][] } {
  const path: [string, string][] = [];
  let t = tree;
  while (typeof t !== 'string') {
    const node = t;
    const hit = node.branches.find(([v]) => v === row[node.attribute]);
    if (!hit) return { label: fallback, path };
    path.push([node.attribute, hit[0]]);
    t = hit[1];
  }
  return { label: t, path };
}

/** The notebook's dict form, {attribute: {value: subtree}}, for comparing with it. */
export function asDict(tree: Tree): unknown {
  return typeof tree === 'string' ? tree : { [tree.attribute]: Object.fromEntries(tree.branches.map(([v, t]) => [v, asDict(t)])) };
}

/* ---------- continuous attributes: every split point ---------- */

export interface Threshold {
  t: number;
  gain: number;
  /** True when the labels on either side of t differ: only these can be the best split. */
  boundary: boolean;
}

/** Gain of the test `value <= t` for every midpoint between consecutive distinct values. */
export function thresholds(values: number[], labels: string[]): Threshold[] {
  const order = values.map((v, i) => [v, labels[i]] as const).sort((a, b) => a[0] - b[0]);
  const distinct = [...new Set(order.map(([v]) => v))];
  const base = entropy(labels);
  return distinct.slice(1).map((b, k) => {
    const a = distinct[k], t = (a + b) / 2;
    const left = order.filter(([v]) => v <= t).map(([, l]) => l), right = order.filter(([v]) => v > t).map(([, l]) => l);
    const gain = base - (left.length / labels.length) * entropy(left) - (right.length / labels.length) * entropy(right);
    // Labels just below and just above t (all of them, when a value repeats).
    const below = new Set(order.filter(([v]) => v === a).map(([, l]) => l)), above = new Set(order.filter(([v]) => v === b).map(([, l]) => l));
    const boundary = below.size > 1 || above.size > 1 || [...below][0] !== [...above][0];
    return { t, gain, boundary };
  });
}
