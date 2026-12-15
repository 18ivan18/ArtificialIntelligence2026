import { describe, expect, it } from 'vitest';
import { DAY_ATTRIBUTES, NEW_DAYS, SIXTY_DAYS } from '../data/sixtyDays';
import { split, type Row } from './dtree';
import { SMALL_TREE, cheapest, cutAt, kidsOf, leafCount, luckOf, luckPrune, luckTest, majority, priceSequence, reducedError, rightOn, type CountNode } from './pruneTree';

const find = (n: CountNode, id: string): CountNode | undefined => (n.id === id ? n : kidsOf(n).map(([, k]) => find(k, id)).find(Boolean));
const at = (id: string) => find(SMALL_TREE, id)!;

describe('the small tree for post-pruning', () => {
  it('holds sixty training days in six leaves, and a mixed enough noise split', () => {
    expect([SMALL_TREE.yes, SMALL_TREE.no, leafCount(SMALL_TREE)]).toEqual([35, 25, 6]);
    expect([at('temperature').yes, at('temperature').no]).toEqual([13, 5]);
  });

  it('is what ID3 grows from the sixty days when a node needs 18 days to be split', () => {
    const grow = (rows: Row[], attributes: string[], id: string): CountNode => {
      const yes = rows.filter((r) => r.play === 'yes').length, no = rows.length - yes;
      if (rows.length < 18 || !yes || !no || !attributes.length) return { id, yes, no };
      const [best, second] = attributes.map((a) => split(rows, a, 'play')).sort((a, b) => b.gain - a.gain);
      if (second) expect(best.gain).toBeGreaterThan(5 * second.gain); // a clear winner, never a tie
      const rest = attributes.filter((a) => a !== best.attribute);
      return { id: best.attribute, test: best.attribute, yes, no, children: Object.fromEntries(best.branches.map((b) => [b.value, grow(rows.filter((r) => r[best.attribute] === b.value), rest, b.value)])) };
    };
    expect(SIXTY_DAYS).toHaveLength(60);
    expect(NEW_DAYS).toHaveLength(22);
    expect(grow(SIXTY_DAYS, DAY_ATTRIBUTES, 'root')).toEqual(SMALL_TREE);
  });

  it('reduced-error: only temperature is cut, and the tree gets better on new days', () => {
    const steps = reducedError(SMALL_TREE, NEW_DAYS);
    expect(steps.map((s) => [s.node.id, s.days.length, s.splitRight, s.leafRight, s.cut])).toEqual([
      ['humidity', 6, 5, 4, false],
      ['temperature', 8, 5, 6, true],
      ['wind', 11, 8, 7, false],
      ['outlook', 22, 17, 13, false],
    ]);
    expect(steps.at(-1)!.after).toEqual(cutAt(SMALL_TREE, 'temperature'));
    expect([rightOn(SMALL_TREE, NEW_DAYS), rightOn(steps.at(-1)!.after, NEW_DAYS)]).toEqual([16, 17]);
    expect(majority(at('temperature'))).toBe('yes');
  });

  it('the luck probabilities are the χ² table with one degree of freedom', () => {
    for (const [x, p] of [[0.455, 0.5], [2.706, 0.1], [3.841, 0.05], [6.635, 0.01], [10.828, 0.001]]) expect(luckOf(x)).toBeCloseTo(p, 3);
  });

  it('χ² at 0.05 also cuts temperature and only temperature', () => {
    const { steps, tree } = luckPrune(SMALL_TREE);
    expect(steps.map((s) => [s.node.id, Number(s.test.delta.toFixed(2)), s.cut])).toEqual([['humidity', 7.36, false], ['temperature', 2.71, true], ['wind', 4, false]]);
    expect(tree).toEqual(cutAt(SMALL_TREE, 'temperature'));
  });

  it('ten times the data gives ten times the Δ, and temperature would stay', () => {
    expect(luckTest(at('temperature'), 10).delta).toBeCloseTo(10 * luckTest(at('temperature')).delta, 9);
  });

  it('cost-complexity: one branch falls at a time, at 1, 2, 3 and 4.5 mistakes per leaf', () => {
    const seq = priceSequence(SMALL_TREE);
    expect(seq.map((t) => [t.cut, t.from, t.leaves, t.mistakes])).toEqual([
      [undefined, 0, 6, 10], ['temperature', 1, 5, 11], ['humidity', 2, 4, 13], ['wind', 3, 3, 16], ['outlook', 4.5, 1, 25],
    ]);
    for (let price = 0; price <= 5; price += 0.5) expect(cheapest(seq, price)).toBe(seq.filter((t) => t.from <= price).length - 1);
    expect(seq.map((t) => rightOn(t.tree, NEW_DAYS))).toEqual([16, 17, 16, 15, 13]);
  });
});
