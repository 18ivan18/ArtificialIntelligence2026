import { describe, expect, it } from 'vitest';
import { romania } from '../data/romania';
import { runSearch, search, type SearchConfig } from './search';
import notebook from './__fixtures__/notebook.json';

// Keys look like "astar|Arad", "beam:2|Oradea", "weighted:1.5|Timisoara" (see scripts/notebook_reference.py).
function parseKey(key: string): { start: string; cfg: SearchConfig } {
  const [algo, start] = key.split('|');
  const [name, param] = algo.split(':');
  if (name === 'beam') return { start, cfg: { algorithm: 'beam', beamWidth: Number(param) } };
  if (name === 'mbastar') return { start, cfg: { algorithm: 'mbastar', limit: Number(param) } };
  if (name === 'weighted') return { start, cfg: { algorithm: 'weighted', weight: Number(param) } };
  return { start, cfg: { algorithm: name as SearchConfig['algorithm'] } };
}

describe('matches 02_informed_search.ipynb', () => {
  const { _extra, ...searches } = notebook;
  for (const [key, expected] of Object.entries(searches) as [string, { path: string[]; cost: number; order: string[] }][]) {
    it(key, () => {
      const { start, cfg } = parseKey(key);
      const result = runSearch(romania, start, cfg);
      expect(result.path).toEqual(expected.path);
      expect(result.cost).toBe(expected.cost);
      expect(result.order).toEqual(expected.order);
    });
  }

  it("reproduces the notebook's weighted A* sweep from Arad", () => {
    const sweep = [1, 1.1, 1.2, 1.5, 2, 5].map((weight) => {
      const r = runSearch(romania, 'Arad', { algorithm: 'weighted', weight });
      return [weight, r.cost, r.expansions];
    });
    expect(sweep).toEqual([[1, 418, 5], [1.1, 418, 4], [1.2, 450, 3], [1.5, 450, 3], [2, 450, 3], [5, 450, 3]]);
  });
});

describe('snapshots', () => {
  it('start with only the start city in the frontier', () => {
    const [first] = search(romania, 'Arad', { algorithm: 'astar' });
    expect(first.kind).toBe('start');
    expect(first.frontier.map((e) => e.city)).toEqual(['Arad']);
  });

  it('are independent copies, so stepping back shows the old state', () => {
    const { steps } = runSearch(romania, 'Arad', { algorithm: 'astar' });
    expect(steps[1].closed).toEqual(['Arad']);
    expect(steps.at(-1)!.closed.length).toBeGreaterThan(1);
  });

  it('record stale duplicates that graph search skips', () => {
    const { steps } = runSearch(romania, 'Timisoara', { algorithm: 'ucs' });
    expect(steps.some((s) => s.kind === 'skip')).toBe(true);
  });

  it('show Beam Search pruning the frontier to k', () => {
    const { steps } = runSearch(romania, 'Arad', { algorithm: 'beam', beamWidth: 1 });
    expect(steps.every((s) => s.frontier.length <= 1)).toBe(true);
    expect(steps.some((s) => s.pruned.length > 0)).toBe(true);
  });
});
