/* A small tree given by its yes / no counts, for explaining post-pruning by hand. All three methods
   judge the same tree: sixty training days, six leaves, and one split (temperature) that is noise. */

export type Answer = 'yes' | 'no';

export interface CountNode {
  id: string;
  /** Training days that reach this node. */
  yes: number;
  no: number;
  /** The attribute tested here, and one child per value. No test: a leaf. */
  test?: string;
  children?: Record<string, CountNode>;
}

export type Day = Record<string, string> & { play: Answer };

const leaf = (id: string, yes: number, no: number): CountNode => ({ id, yes, no });
const inner = (id: string, test: string, children: Record<string, CountNode>): CountNode => {
  const kids = Object.values(children);
  return { id, test, children, yes: kids.reduce((s, k) => s + k.yes, 0), no: kids.reduce((s, k) => s + k.no, 0) };
};

export const SMALL_TREE: CountNode = inner('outlook', 'outlook', {
  sunny: inner('humidity', 'humidity', { high: leaf('high', 1, 12), normal: leaf('normal', 4, 2) }),
  overcast: leaf('overcast', 15, 1),
  rain: inner('wind', 'wind', {
    weak: inner('temperature', 'temperature', { warm: leaf('warm', 12, 3), cool: leaf('cool', 1, 2) }),
    strong: leaf('strong', 2, 5),
  }),
});

export const majority = (n: CountNode): Answer => (n.yes >= n.no ? 'yes' : 'no');
export const kidsOf = (n: CountNode): [value: string, child: CountNode][] => Object.entries(n.children ?? {});
export const leafCount = (n: CountNode): number => (n.children ? kidsOf(n).reduce((s, [, k]) => s + leafCount(k), 0) : 1);
export const answerFor = (n: CountNode, day: Day): Answer => (n.children ? answerFor(n.children[day[n.test!]], day) : majority(n));
export const rightOn = (n: CountNode, on: Day[]): number => on.filter((d) => answerFor(n, d) === d.play).length;

/** The same tree with the node `id` turned into a leaf. */
export function cutAt(n: CountNode, id: string): CountNode {
  if (n.id === id) return leaf(n.id, n.yes, n.no);
  if (!n.children) return n;
  return { ...n, children: Object.fromEntries(kidsOf(n).map(([v, k]) => [v, cutAt(k, id)])) };
}

export interface Judgement {
  /** The node being judged, its subtree already pruned, and the whole tree at that moment. */
  node: CountNode;
  before: CountNode;
  after: CountNode;
  days: Day[];
  splitRight: number;
  leafRight: number;
  cut: boolean;
}

/** Reduced-error pruning, children before parents: cut when a leaf gets at least as many new days right. */
export function reducedError(root: CountNode, validation: Day[]): Judgement[] {
  const out: Judgement[] = [];
  let tree = root;
  const visit = (n: CountNode, here: Day[]): CountNode => {
    if (!n.children) return n;
    const node: CountNode = { ...n, children: Object.fromEntries(kidsOf(n).map(([v, k]) => [v, visit(k, here.filter((d) => d[n.test!] === v))])) };
    const splitRight = rightOn(node, here), leafRight = here.filter((d) => d.play === majority(node)).length;
    const cut = leafRight >= splitRight;
    const before = tree;
    if (cut) tree = cutAt(tree, node.id);
    out.push({ node, before, after: tree, days: here, splitRight, leafRight, cut });
    return cut ? leaf(node.id, node.yes, node.no) : node;
  };
  visit(root, validation);
  return out;
}

/* ---------- χ²: could this split be luck? ---------- */

export interface LuckTest {
  /** Per branch: what it holds, and what it would hold with the parent's proportions. */
  branches: { value: string; yes: number; no: number; expectedYes: number; expectedNo: number }[];
  delta: number;
  /** How often luck alone gives a Δ at least this large (two branches, so one degree of freedom). */
  luck: number;
}

/** P(χ² with one degree of freedom >= x) = erfc(√(x/2)), with the Numerical Recipes erfc (error < 1.2e-7). */
export function luckOf(x: number): number {
  const z = Math.sqrt(x / 2), t = 1 / (1 + z / 2);
  const c = [-1.26551223, 1.00002368, 0.37409196, 0.09678418, -0.18628806, 0.27886807, -1.13520398, 1.48851587, -0.82215223, 0.17087277];
  return t * Math.exp(-z * z + c.reduceRight((s, v) => s * t + v, 0));
}

/** `times` multiplies every count: the same proportions, backed by more data. */
export function luckTest(n: CountNode, times = 1): LuckTest {
  const total = n.yes + n.no;
  const branches = kidsOf(n).map(([value, k]) => {
    const size = (k.yes + k.no) * times;
    return { value, yes: k.yes * times, no: k.no * times, expectedYes: (size * n.yes) / total, expectedNo: (size * n.no) / total };
  });
  const delta = branches.reduce((s, b) => s + (b.yes - b.expectedYes) ** 2 / b.expectedYes + (b.no - b.expectedNo) ** 2 / b.expectedNo, 0);
  return { branches, delta, luck: luckOf(delta) };
}

export interface LuckStep { node: CountNode; before: CountNode; after: CountNode; test: LuckTest; cut: boolean }

/** χ² pruning, bottom-up: judge only tests whose branches are all leaves, cut when Δ is below the critical value. */
export function luckPrune(root: CountNode, critical = 3.841): { steps: LuckStep[]; tree: CountNode } {
  const steps: LuckStep[] = [];
  let tree = root;
  const visit = (n: CountNode): CountNode => {
    if (!n.children) return n;
    const node: CountNode = { ...n, children: Object.fromEntries(kidsOf(n).map(([v, k]) => [v, visit(k)])) };
    if (kidsOf(node).some(([, k]) => k.children)) return node;
    const test = luckTest(node), cut = test.delta < critical, before = tree;
    if (cut) tree = cutAt(tree, node.id);
    steps.push({ node, before, after: tree, test, cut });
    return cut ? leaf(node.id, node.yes, node.no) : node;
  };
  visit(root);
  return { steps, tree };
}

/* ---------- cost-complexity: is it worth the price of its leaves? ---------- */

/** Training days the tree gets wrong. */
export const mistakes = (n: CountNode): number => (n.children ? kidsOf(n).reduce((s, [, k]) => s + mistakes(k), 0) : Math.min(n.yes, n.no));

export interface PricedTree { tree: CountNode; leaves: number; mistakes: number; /** The price per leaf from which this tree is the cheapest. */ from: number; /** The split cut to get here. */ cut?: string }

/** The nested sequence: cut the split that saves the fewest mistakes per extra leaf, again and again. */
export function priceSequence(root: CountNode): PricedTree[] {
  const out: PricedTree[] = [{ tree: root, leaves: leafCount(root), mistakes: mistakes(root), from: 0 }];
  for (let tree = root; tree.children; ) {
    const links: { id: string; g: number }[] = [];
    (function visit(n: CountNode) {
      if (!n.children) return;
      links.push({ id: n.id, g: (Math.min(n.yes, n.no) - mistakes(n)) / (leafCount(n) - 1) });
      kidsOf(n).forEach(([, k]) => visit(k));
    })(tree);
    const weakest = links.reduce((a, b) => (b.g < a.g ? b : a));
    tree = cutAt(tree, weakest.id);
    out.push({ tree, leaves: leafCount(tree), mistakes: mistakes(tree), from: weakest.g, cut: weakest.id });
  }
  return out;
}

/** Index of the cheapest tree at this price per leaf; ties go to the smaller tree. */
export const cheapest = (trees: PricedTree[], price: number): number =>
  trees.reduce((best, t, i) => (t.mistakes + price * t.leaves <= trees[best].mistakes + price * trees[best].leaves + 1e-9 ? i : best), 0);
