/* Best-first search as a generator of snapshots.

   One loop covers the whole family from the notebook: only the priority f(n) and an optional
   frontier cap change between UCS, Greedy, A*, Weighted A* and Beam Search. The loop mirrors the
   notebook line for line (a heap of (f, city, g, parent) tuples, a closed set, stale duplicates
   skipped on pop), so the widgets show exactly what the Python code does. search.test.ts checks
   that against output recorded from the notebook itself. */

import type { Graph } from './graph';

export type AlgorithmId = 'ucs' | 'greedy' | 'astar' | 'weighted' | 'beam' | 'mbastar';

export interface SearchConfig {
  algorithm: AlgorithmId;
  /** W in f(n) = g(n) + W·h(n). Weighted A* only. */
  weight?: number;
  /** k, the frontier cap. Beam Search only. */
  beamWidth?: number;
  /** Frontier cap for memory-bounded A*. */
  limit?: number;
}

export interface AlgorithmInfo {
  label: string;
  /** The evaluation function as TeX-free text, for buttons and logs. */
  rule: string;
  priority: (g: number, h: number, cfg: SearchConfig) => number;
}

export const ALGORITHMS: Record<AlgorithmId, AlgorithmInfo> = {
  ucs: { label: 'Uniform-Cost', rule: 'f = g', priority: (g) => g },
  greedy: { label: 'Greedy Best-First', rule: 'f = h', priority: (_g, h) => h },
  astar: { label: 'A*', rule: 'f = g + h', priority: (g, h) => g + h },
  // Written as g + W·h, in that order, so floating-point results match the notebook exactly.
  weighted: { label: 'Weighted A*', rule: 'f = g + W·h', priority: (g, h, cfg) => g + (cfg.weight ?? 1) * h },
  beam: { label: 'Beam Search', rule: 'f = h, keep best k', priority: (_g, h) => h },
  mbastar: { label: 'Memory-bounded A*', rule: 'f = g + h, keep best limit', priority: (g, h) => g + h },
};

/** One frontier entry: the notebook's heap tuple (f, city, g, parent). */
export interface Entry {
  f: number;
  city: string;
  g: number;
  parent: string;
}

export type StepKind = 'start' | 'expand' | 'skip' | 'goal' | 'fail';

export interface SearchStep {
  kind: StepKind;
  /** The entry popped at this step (null for start and fail). */
  current: Entry | null;
  /** Frontier after this step, in the order it will be popped. */
  frontier: Entry[];
  /** Cities expanded so far, in order. */
  closed: string[];
  /** How each closed city was reached: the search tree so far. */
  parents: Record<string, string>;
  /** Cities pushed during this step. */
  generated: string[];
  /** Entries Beam Search cut from the frontier during this step. */
  pruned: Entry[];
  /** Start-to-goal path, on the goal step only. */
  path: string[] | null;
  /** Non-goal expansions so far: the notebook's `expansions` counter. */
  expansions: number;
  message: string;
}

/** Python's tuple ordering on (f, city, g, parent), which is what decides ties in heapq. */
export function compareEntries(a: Entry, b: Entry): number {
  if (a.f !== b.f) return a.f - b.f;
  if (a.city !== b.city) return a.city < b.city ? -1 : 1;
  if (a.g !== b.g) return a.g - b.g;
  return a.parent < b.parent ? -1 : a.parent > b.parent ? 1 : 0;
}

export const fmt = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));

function describe(e: Entry, graph: Graph) {
  return `${e.city} (g=${fmt(e.g)}, h=${graph.nodes[e.city].h}, f=${fmt(e.f)})`;
}

export function* search(graph: Graph, start: string, cfg: SearchConfig): Generator<SearchStep> {
  const info = ALGORITHMS[cfg.algorithm];
  const f = (g: number, city: string) => info.priority(g, graph.nodes[city].h, cfg);
  const cap = cfg.algorithm === 'beam' ? cfg.beamWidth ?? 2 : cfg.algorithm === 'mbastar' ? cfg.limit ?? 3 : Infinity;

  let frontier: Entry[] = [{ f: f(0, start), city: start, g: 0, parent: start }];
  const closed: string[] = [];
  const closedSet = new Set<string>();
  const parents: Record<string, string> = {};
  let expansions = 0;

  const snapshot = (s: Pick<SearchStep, 'kind' | 'current' | 'message'> & Partial<SearchStep>): SearchStep => ({
    generated: [],
    pruned: [],
    path: null,
    ...s,
    frontier: [...frontier].sort(compareEntries),
    closed: [...closed],
    parents: { ...parents },
    expansions,
  });

  yield snapshot({ kind: 'start', current: null, message: `Put ${start} in the frontier with f = ${fmt(frontier[0].f)}.` });

  while (frontier.length) {
    frontier.sort(compareEntries);
    const current = frontier.shift()!;

    if (closedSet.has(current.city)) {
      yield snapshot({
        kind: 'skip',
        current,
        message: `Pop ${current.city} again (f=${fmt(current.f)}), but it is already expanded: skip the stale copy.`,
      });
      continue;
    }

    parents[current.city] = current.parent;

    if (current.city === graph.goal) {
      const path = [current.city];
      while (path[0] !== start) path.unshift(parents[path[0]]);
      closed.push(current.city);
      yield snapshot({
        kind: 'goal',
        current,
        path,
        message: `Pop ${describe(current, graph)}: the goal. Path cost ${fmt(current.g)}, after ${expansions} expansions.`,
      });
      return;
    }

    const generated: string[] = [];
    for (const [next, cost] of graph.adj[current.city]) {
      if (closedSet.has(next)) continue;
      const g = current.g + cost;
      frontier.push({ f: f(g, next), city: next, g, parent: current.city });
      generated.push(next);
    }

    let pruned: Entry[] = [];
    if (frontier.length > cap) {
      frontier.sort(compareEntries);
      pruned = frontier.splice(cap);
    }

    closed.push(current.city);
    closedSet.add(current.city);
    expansions++;

    const pushed = generated.length ? `push ${generated.join(', ')}` : 'nothing new to push';
    const cut = pruned.length ? `. Keep the best ${cap}, drop ${pruned.map((e) => e.city).join(', ')}` : '';
    yield snapshot({ kind: 'expand', current, generated, pruned, message: `Expand ${describe(current, graph)}: ${pushed}${cut}.` });
  }

  yield snapshot({
    kind: 'fail',
    current: null,
    message: Number.isFinite(cap)
      ? `The frontier is empty: every route to ${graph.goal} was pruned. A capped frontier gives up completeness.`
      : `The frontier is empty: ${graph.goal} is unreachable.`,
  });
}

export interface SearchResult {
  steps: SearchStep[];
  path: string[] | null;
  cost: number | null;
  /** Cities popped and expanded, goal included: what the notebook draws, in order. */
  order: string[];
  expansions: number;
}

export function runSearch(graph: Graph, start: string, cfg: SearchConfig): SearchResult {
  const steps = [...search(graph, start, cfg)];
  const last = steps[steps.length - 1];
  return {
    steps,
    path: last.path,
    cost: last.kind === 'goal' ? last.current!.g : null,
    order: steps.filter((s) => s.kind === 'expand' || s.kind === 'goal').map((s) => s.current!.city),
    expansions: last.expansions,
  };
}
