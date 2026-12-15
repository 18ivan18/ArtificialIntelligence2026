import { describe, expect, it } from 'vitest';
import { WEATHER, WEATHER_ATTRIBUTES } from '../data/weather';
import { classify, id3 } from './dtree';
import { forestLeaves, growForest, voteOf, type ForestNode } from './forest';

const day = { outlook: 'sunny', temperature: 'cool', humidity: 'high', wind: 'strong' };
const grow = (seed: number) => growForest(WEATHER, WEATHER_ATTRIBUTES, 'play', 101, seed);
const nodes = (n: ForestNode): ForestNode[] => [n, ...n.kids.flatMap(nodes)];

describe('random forest on the fourteen days', () => {
  const forest = grow(7);
  it('every tree draws fourteen days with replacement, and chooses among at most two attributes', () => {
    for (const t of forest) {
      expect(t.times.reduce((a, b) => a + b, 0)).toBe(14);
      expect(t.root.yes + t.root.no).toBe(14);
      for (const n of nodes(t.root)) if (n.test) { expect(n.offered).toContain(n.test); expect(new Set(n.offered).size).toBe(n.offered.length); expect(n.offered.length).toBeLessThanOrEqual(2); }
    }
  });
  it('on average a tree misses about 1/e of the days', () => {
    const missed = [1, 2, 3, 4, 5].flatMap(grow).map((t) => t.times.filter((x) => x === 0).length / 14);
    expect(missed.reduce((a, b) => a + b, 0) / missed.length).toBeCloseTo((13 / 14) ** 14, 1);
  });
  it('the votes shown in the widget', () => {
    const votes = forest.map((t) => voteOf(t, day));
    expect(votes.slice(0, 5)).toEqual(['yes', 'no', 'no', 'no', 'yes']);
    expect(votes.filter((v) => v === 'no')).toHaveLength(72);
    for (const t of forest.slice(0, 5)) { expect(forestLeaves(t.root)).toBeLessThanOrEqual(6); expect(Math.max(...nodes(t.root).map((n) => n.depth))).toBeLessThanOrEqual(3); }
    expect(new Set(forest.slice(0, 5).map((t) => t.root.test)).size).toBe(3);
  });
  it('the answer does not hinge on the seed, and the single ID3 tree agrees', () => {
    for (let seed = 1; seed <= 50; seed++) expect(grow(seed).filter((t) => voteOf(t, day) === 'no').length).toBeGreaterThan(50);
    expect(classify(id3(WEATHER, WEATHER_ATTRIBUTES, 'play').tree, day).label).toBe('no');
  });
});
