import { describe, expect, it } from 'vitest';
import { DAY_ATTRIBUTES, NEW_DAYS, SIXTY_DAYS } from '../data/sixtyDays';
import { answerOf, daysIn, gainFor, growDays, leavesOf, type DayLimits, type GrownNode } from './growDays';
import { SMALL_TREE, leafCount } from './pruneTree';
import type { Row } from './dtree';

const FULL = growDays(SIXTY_DAYS, DAY_ATTRIBUTES);
const none: DayLimits = { N: 4, K: 2, G: 0 };
const size = (l: Partial<DayLimits>) => leavesOf(FULL, 60, { ...none, ...l }).length;
const right = (rows: Row[], l: Partial<DayLimits>) => rows.filter((r) => answerOf(FULL, r, 60, { ...none, ...l }) === r.play).length;
const at = (id: string, n: GrownNode = FULL): GrownNode | undefined => (n.id === id ? n : n.kids.map((k) => at(id, k)).find(Boolean));

describe('pre-pruning on the sixty days', () => {
  it('the numbers quoted on the page', () => {
    expect([size({}), right(SIXTY_DAYS, {}), right(NEW_DAYS, {})]).toEqual([16, 51, 17]);
    expect([size({ N: 2 }), right(NEW_DAYS, { N: 2 })]).toEqual([6, 17]);
    expect([0, 1, 2, 3, 4].map((N) => size({ N }))).toEqual([1, 3, 6, 11, 16]);
  });
  it('K = 18 is the tree used for post-pruning', () => {
    expect(size({ K: 18 })).toBe(leafCount(SMALL_TREE));
    expect(leavesOf(FULL, 60, { ...none, K: 18 }).map(({ node }) => `${node.yes}/${node.no}`).sort()).toEqual(['1/12', '1/2', '12/3', '15/1', '2/5', '4/2']);
  });
  it('the G trap: a three-day box out-gains the root, so G = 0.23 leaves no tree; weighing fixes it', () => {
    const tiny = at('root/rain/weak/cool')!;
    expect([daysIn(tiny), Number(tiny.gain.toFixed(3)), Number(FULL.gain.toFixed(3))]).toEqual([3, 0.252, 0.222]);
    expect(size({ G: 0.23 })).toBe(1);
    expect(gainFor(tiny, 60, true)).toBeCloseTo(0.0126, 4);
    expect(leavesOf(FULL, 60, { ...none, G: 0.04, weighted: true }).map(({ node }) => node.id)).toEqual(
      ['root/overcast', 'root/rain/strong', 'root/rain/weak', 'root/sunny/high', 'root/sunny/normal']);
  });
});
