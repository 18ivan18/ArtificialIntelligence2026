import { split, type Row } from './dtree';

/* ID3 with the homework's three pre-pruning limits, for drawing. A limit never changes which attribute
   a node would test, only whether it is tested, so every pre-pruned tree is the full tree with some
   branches never grown. */

export interface GrownNode {
  /** The path from the root, unique in the tree. */
  id: string;
  /** The attribute value on the branch into this node; empty at the root. */
  value: string;
  depth: number;
  yes: number;
  no: number;
  /** The best test here, with its gain in bits, unless nothing is left to gain. */
  test?: string;
  gain: number;
  kids: GrownNode[];
}

export interface DayLimits { N: number; K: number; G: number; /** Multiply each gain by the node's share of all days. */ weighted?: boolean }
export type Stop = 'N' | 'K' | 'G' | 'done';

export function growDays(rows: Row[], attributes: string[], value = '', id = 'root', depth = 0): GrownNode {
  const yes = rows.filter((r) => r.play === 'yes').length;
  const node: GrownNode = { id, value, depth, yes, no: rows.length - yes, gain: 0, kids: [] };
  const best = attributes.map((a) => split(rows, a, 'play')).reduce<ReturnType<typeof split> | null>((b, s) => (!b || s.gain > b.gain + 1e-12 ? s : b), null);
  if (!best || best.gain < 1e-9) return node; // pure, no attributes left, or none of them helps
  const rest = attributes.filter((a) => a !== best.attribute);
  return {
    ...node, test: best.attribute, gain: best.gain,
    kids: best.branches.map((b) => growDays(rows.filter((r) => r[best.attribute] === b.value), rest, b.value, `${id}/${b.value}`, depth + 1)),
  };
}

export const daysIn = (n: GrownNode): number => n.yes + n.no;
export const saysOf = (n: GrownNode): 'yes' | 'no' => (n.yes >= n.no ? 'yes' : 'no');
export const gainFor = (n: GrownNode, total: number, weighted = false): number => (weighted ? (n.gain * daysIn(n)) / total : n.gain);

/** Why a node is a leaf under these limits; null when it is split. */
export function stopOf(n: GrownNode, total: number, l: DayLimits): Stop | null {
  if (!n.test) return 'done';
  if (n.depth >= l.N) return 'N';
  if (daysIn(n) < l.K) return 'K';
  if (gainFor(n, total, l.weighted) < l.G) return 'G';
  return null;
}

/** The leaves of the limited tree, left to right, each with the reason it stopped. */
export function leavesOf(n: GrownNode, total: number, l: DayLimits): { node: GrownNode; stop: Stop }[] {
  const stop = stopOf(n, total, l);
  return stop ? [{ node: n, stop }] : n.kids.flatMap((k) => leavesOf(k, total, l));
}

/** The limited tree's answer; a value never seen in training falls back to the majority here. */
export function answerOf(n: GrownNode, row: Row, total: number, l: DayLimits): string {
  const kid = stopOf(n, total, l) ? undefined : n.kids.find((k) => k.value === row[n.test!]);
  return kid ? answerOf(kid, row, total, l) : saysOf(n);
}
