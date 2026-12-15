import type { Row } from './dtree';

/* AdaBoost on the fourteen days. Each member is a stump: one yes-or-no question, "attribute = value?",
   with one answer when it holds and the other when it does not. */

export interface DayStump { attribute: string; value: string; then: string; otherwise: string }
export interface DayRound {
  stump: DayStump;
  /** Weights the stump was chosen on, and after the update. */
  before: number[];
  after: number[];
  wrong: boolean[];
  error: number;
  /** Its say in the final vote: ½ ln((1 − error) / error). */
  say: number;
}

export const stumpSays = (s: DayStump, r: Row): string => (r[s.attribute] === s.value ? s.then : s.otherwise);

export function boostDays(rows: Row[], attributes: string[], target: string, count: number): DayRound[] {
  const stumps = attributes.flatMap((attribute) => [...new Set(rows.map((r) => r[attribute]))].flatMap((value) => [
    { attribute, value, then: 'yes', otherwise: 'no' }, { attribute, value, then: 'no', otherwise: 'yes' },
  ]));
  let w = rows.map(() => 1 / rows.length);
  return Array.from({ length: count }, () => {
    const before = w;
    const errorOf = (s: DayStump) => rows.reduce((sum, r, i) => sum + (stumpSays(s, r) === r[target] ? 0 : before[i]), 0);
    const stump = stumps.reduce((best, s) => (errorOf(s) < errorOf(best) - 1e-9 ? s : best));
    const error = errorOf(stump), wrong = rows.map((r) => stumpSays(stump, r) !== r[target]);
    const raw = before.map((v, i) => (wrong[i] ? v : (v * error) / (1 - error)));
    const total = raw.reduce((a, b) => a + b, 0);
    w = raw.map((v) => v / total);
    return { stump, before, after: w, wrong, error, say: 0.5 * Math.log((1 - error) / error) };
  });
}

/** The weighted vote for one day: above 0 means yes. */
export const teamVote = (rounds: DayRound[], r: Row): number => rounds.reduce((s, m) => s + (stumpSays(m.stump, r) === 'yes' ? m.say : -m.say), 0);
