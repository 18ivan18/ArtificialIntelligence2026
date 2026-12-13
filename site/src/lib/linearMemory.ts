/* Hill climbing, IDA* and RBFS on the Romania map, as step-by-step traces. Each mirrors the function
   of the same name in 02_informed_search.ipynb (same neighbour order, same tie-breaking, same
   counters); linearMemory.test.ts checks paths, costs and counts against output recorded from it. */

import type { Graph } from './graph';

const h = (g: Graph, c: string) => g.nodes[c].h;
const fmt = (x: number) => (Number.isFinite(x) ? String(x) : '∞');

/* ---------- hill climbing (hill_climbing) ---------- */

export interface HillStep {
  kind: 'start' | 'move' | 'ok' | 'fail';
  message: string;
  current: string;
  path: string[];
  cost: number;
  /** The neighbours just compared, and which one won. */
  neighbours?: { city: string; h: number }[];
  best?: string;
}

export function hillClimb(g: Graph, start: string): HillStep[] {
  const steps: HillStep[] = [];
  let curr = start, cost = 0;
  const path = [start];
  steps.push({ kind: 'start', current: curr, path: [...path], cost, message: `Start at ${start} (h = ${h(g, start)}). Only the current city is remembered.` });
  while (curr !== g.goal) {
    let best: string | null = null, bestW = 0;
    for (const [node, w] of g.adj[curr]) if (best === null || h(g, node) < h(g, best)) { best = node; bestW = w; }
    const neighbours = g.adj[curr].map(([c]) => ({ city: c, h: h(g, c) }));
    if (best === null || h(g, best) >= h(g, curr)) {
      steps.push({ kind: 'fail', current: curr, path: [...path], cost, neighbours, best: best ?? undefined, message: `Every neighbour of ${curr} looks further from the goal (the best, ${best}, has h = ${best ? h(g, best) : '—'} ≥ ${h(g, curr)}). A local minimum: stuck here after ${cost} miles, without reaching ${g.goal}.` });
      return steps;
    }
    steps.push({ kind: 'move', current: curr, path: [...path], cost, neighbours, best, message: `From ${curr} (h = ${h(g, curr)}), look only at the neighbours and take the one with the smallest h: ${best} (h = ${h(g, best)}).` });
    curr = best;
    cost += bestW;
    path.push(curr);
  }
  steps.push({ kind: 'ok', current: curr, path: [...path], cost, message: `Reached ${g.goal} at cost ${cost}, without ever looking back.` });
  return steps;
}

/* ---------- IDA* (ida_star) ---------- */

export interface IdaStep {
  kind: 'start' | 'move' | 'drop' | 'apply' | 'ok' | 'fail';
  message: string;
  round: number;
  limit: number;
  /** The DFS path (the recursion stack), start first. */
  stack: string[];
  /** Cities this round cut off, with the f that exceeded the limit. */
  pruned: Record<string, number>;
  /** Cities expanded so far in this round. */
  expandedThisRound: string[];
  current: string | null;
  f?: number;
  expansions: number;
  result?: { path: string[]; cost: number };
}

export function idaStar(g: Graph, start: string): IdaStep[] {
  const steps: IdaStep[] = [];
  let expansions = 0, round = 0, limit = h(g, start);
  let result: { path: string[]; cost: number } | null = null;
  let pruned: Record<string, number> = {}, expandedThisRound: string[] = [];
  const snap = (kind: IdaStep['kind'], message: string, stack: string[], current: string | null, f?: number) =>
    steps.push({ kind, message, round, limit, stack: [...stack], pruned: { ...pruned }, expandedThisRound: [...expandedThisRound], current, f, expansions, result: result ?? undefined });

  function search(curr: string, dist: number, path: string[], onPath: Set<string>): number {
    const f = dist + h(g, curr);
    if (f > limit) {
      pruned[curr] = Math.min(pruned[curr] ?? Infinity, f);
      snap('drop', `${curr}: f = ${dist} + ${h(g, curr)} = ${f} > ${limit}. Cut off; hand f back up.`, path, curr, f);
      return f;
    }
    if (curr === g.goal) {
      result = { path: [...path], cost: dist };
      snap('ok', `${curr}: f = ${f} ≤ ${limit}, and it is the goal. Cost ${dist}, after ${round} rounds and ${expansions} expansions.`, path, curr, f);
      return f;
    }
    expansions++;
    expandedThisRound.push(curr);
    snap('move', `${curr}: f = ${dist} + ${h(g, curr)} = ${f} ≤ ${limit}. Expand it, depth first.`, path, curr, f);
    let smallestOver = Infinity;
    for (const [node, w] of g.adj[curr]) {
      if (onPath.has(node)) continue;
      path.push(node);
      onPath.add(node);
      const t = search(node, dist + w, path, onPath);
      if (result) return t;
      smallestOver = Math.min(smallestOver, t);
      path.pop();
      onPath.delete(node);
    }
    return smallestOver;
  }

  for (;;) {
    round++;
    pruned = {};
    expandedThisRound = [];
    snap('start', `Round ${round}: depth-first search through cities with f ≤ ${limit} only.${round === 1 ? ` The first limit is h(${start}) = ${limit}: nothing can do better than that.` : ''}`, [start], start);
    const t = search(start, 0, [start], new Set([start]));
    if (result) return steps;
    if (t === Infinity) {
      snap('fail', 'Nothing was cut off: there is no path.', [], null);
      return steps;
    }
    const prev = limit;
    limit = t;
    snap('apply', `The goal is not within limit ${prev}. The new limit is the smallest f that was cut off: ${t}. Start again from scratch, remembering nothing from this round.`, [], null);
  }
}

/* ---------- RBFS (rbfs) ---------- */

export interface RbfsFrame {
  city: string;
  fLimit: number;
  /** Successors as [f, city, g], in the order the solution keeps them (sorted by f each time). */
  successors: [number, string, number][];
}

export interface RbfsStep {
  kind: 'start' | 'move' | 'apply' | 'drop' | 'ok' | 'fail';
  message: string;
  /** The recursion stack, outermost first. */
  frames: RbfsFrame[];
  current: string;
  expansions: number;
  result?: { path: string[]; cost: number };
}

export function rbfs(g: Graph, start: string): RbfsStep[] {
  const steps: RbfsStep[] = [];
  let expansions = 0;
  const frames: RbfsFrame[] = [];
  const snap = (kind: RbfsStep['kind'], message: string, current: string, result?: RbfsStep['result']) =>
    steps.push({ kind, message, current, expansions, result, frames: frames.map((fr) => ({ ...fr, successors: fr.successors.map((s) => [...s] as [number, string, number]) })) });

  function search(city: string, costSoFar: number, fValue: number, fLimit: number, path: string[], onPath: Set<string>): [string[] | null, number] {
    if (city === g.goal) return [[...path], fValue];
    expansions++;
    const successors: [number, string, number][] = [];
    for (const [nxt, w] of g.adj[city]) {
      if (onPath.has(nxt)) continue;
      const childCost = costSoFar + w;
      successors.push([Math.max(childCost + h(g, nxt), fValue), nxt, childCost]);
    }
    const frame: RbfsFrame = { city, fLimit, successors };
    frames.push(frame);
    snap('move', `Expand ${city} (f-limit ${fmt(fLimit)}). Each successor gets f = max(g + h, f of ${city})${fValue === costSoFar + h(g, city) ? '' : `, so at least ${fValue}`}.`, city);
    if (!successors.length) {
      frames.pop();
      return [null, Infinity];
    }
    for (;;) {
      successors.sort((a, b) => a[0] - b[0]);
      const best = successors[0];
      if (best[0] > fLimit) {
        snap('drop', `The best successor of ${city}, ${best[1]}, has f = ${best[0]} > ${fmt(fLimit)}: something higher up is better. Unwind, and remember ${best[0]} for ${city}.`, city);
        frames.pop();
        return [null, best[0]];
      }
      const alternative = successors.length > 1 ? successors[1][0] : Infinity;
      snap('apply', `Go down into ${best[1]} (f = ${best[0]}) with limit min(${fmt(fLimit)}, ${fmt(alternative)}) = ${fmt(Math.min(fLimit, alternative))}: the second-best option.`, best[1]);
      path.push(best[1]);
      onPath.add(best[1]);
      const [result, backedUp] = search(best[1], best[2], best[0], Math.min(fLimit, alternative), path, onPath);
      best[0] = backedUp;
      path.pop();
      onPath.delete(best[1]);
      if (result) {
        frames.pop();
        return [result, best[0]];
      }
      snap('apply', `Back in ${city}: ${best[1]} now costs ${fmt(backedUp)} (backed up). Re-sort and choose again.`, city);
    }
  }

  frames.length = 0;
  snap('start', `Start at ${start} with an infinite limit. Only the current path and the siblings of each node on it are kept.`, start);
  const [result] = search(start, 0, h(g, start), Infinity, [start], new Set([start]));
  if (!result) {
    snap('fail', 'There is no path.', start);
    return steps;
  }
  let cost = 0;
  for (let i = 0; i + 1 < result.length; i++) cost += Math.min(...g.adj[result[i]].filter(([n]) => n === result[i + 1]).map(([, w]) => w));
  snap('ok', `${g.goal}: cost ${cost} after ${expansions} expansions, holding only the path in memory.`, g.goal, { path: result, cost });
  return steps;
}
