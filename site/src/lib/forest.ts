import { plurality, split, type Row } from './dtree';
import { rng } from './knn';

/* A random forest of ID3 trees, small enough to draw. Two sources of chance: every tree gets its own
   days, drawn with replacement, and every box may only choose between `offer` random attributes. */

export interface ForestNode {
  id: string;
  /** The attribute value on the branch into this box; empty at the root. */
  value: string;
  depth: number;
  yes: number;
  no: number;
  says: string;
  /** The attribute asked about, and the ones this box was allowed to choose from. Leaves have neither. */
  test?: string;
  offered: string[];
  kids: ForestNode[];
}
export interface ForestTree {
  /** How many times each day was drawn; 0 means this tree never sees it. */
  times: number[];
  root: ForestNode;
}

function grow(rows: Row[], attributes: string[], target: string, offer: number, random: () => number, value = '', id = 'root', depth = 0): ForestNode {
  const labels = rows.map((r) => r[target]);
  const yes = labels.filter((l) => l === 'yes').length;
  const node: ForestNode = { id, value, depth, yes, no: rows.length - yes, says: plurality(labels), offered: [], kids: [] };
  // an attribute with the same value on all days here cannot split them, so it is never offered
  const pool = attributes.filter((a) => new Set(rows.map((r) => r[a])).size > 1);
  if (new Set(labels).size === 1 || pool.length === 0) return node;
  const offered: string[] = [];
  while (offered.length < offer && pool.length) offered.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  const best = offered.map((a) => split(rows, a, target)).reduce((b, s) => (s.gain > b.gain + 1e-12 ? s : b));
  const rest = attributes.filter((a) => a !== best.attribute);
  return {
    ...node, test: best.attribute, offered,
    kids: best.branches.map((b) => grow(rows.filter((r) => r[best.attribute] === b.value), rest, target, offer, random, b.value, `${id}/${b.value}`, depth + 1)),
  };
}

export function growForest(rows: Row[], attributes: string[], target: string, count: number, seed: number, offer = 2): ForestTree[] {
  const random = rng(seed);
  return Array.from({ length: count }, () => {
    const times = rows.map(() => 0);
    for (let i = 0; i < rows.length; i++) times[Math.floor(random() * rows.length)]++;
    const bag = rows.flatMap((r, i) => Array<Row>(times[i]).fill(r));
    return { times, root: grow(bag, attributes, target, offer, random) };
  });
}

/** The boxes a day visits. A value the tree never saw stops it early, and that box answers. */
export function pathOf(root: ForestNode, row: Row): ForestNode[] {
  const kid = root.kids.find((k) => k.value === row[root.test!]);
  return kid ? [root, ...pathOf(kid, row)] : [root];
}
export const voteOf = (tree: ForestTree, row: Row): string => pathOf(tree.root, row).at(-1)!.says;
export const forestLeaves = (n: ForestNode): number => (n.kids.length ? n.kids.reduce((s, k) => s + forestLeaves(k), 0) : 1);
