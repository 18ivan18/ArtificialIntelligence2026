import { describe, expect, it } from 'vitest';
import { WEATHER, WEATHER_ATTRIBUTES } from '../data/weather';
import { boostDays, teamVote } from './boostDays';

describe('AdaBoost on the fourteen days', () => {
  const rounds = boostDays(WEATHER, WEATHER_ATTRIBUTES, 'play', 3);
  const numbers = (flags: boolean[]) => flags.flatMap((f, i) => (f ? [i + 1] : []));
  it('picks these three stumps, making these mistakes', () => {
    expect(rounds.map((r) => [r.stump.attribute, r.stump.value, r.stump.then, numbers(r.wrong)])).toEqual([
      ['outlook', 'sunny', 'no', [6, 9, 11, 14]], ['humidity', 'high', 'no', [3, 4, 6, 12]], ['outlook', 'rain', 'no', [1, 2, 4, 5, 8, 10]],
    ]);
    expect(rounds.map((r) => Number(r.say.toFixed(2)))).toEqual([0.46, 0.48, 0.51]);
  });
  it('after every update the mistakes hold exactly half of the weight', () => {
    for (const r of rounds) {
      expect(r.after.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      expect(r.after.filter((_, i) => r.wrong[i]).reduce((a, b) => a + b, 0)).toBeCloseTo(0.5, 12);
    }
    expect([rounds[0].after[5], rounds[0].after[0]].map((v) => Number(v.toFixed(3)))).toEqual([0.125, 0.05]);
  });
  it('the team gets 12 of 14 right, missing only D4 and D6', () => {
    expect(numbers(WEATHER.map((r) => (teamVote(rounds, r) > 0 ? 'yes' : 'no') !== r.play))).toEqual([4, 6]);
  });
});
