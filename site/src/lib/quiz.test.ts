import { describe, expect, it } from 'vitest';
import { topic08Quiz } from '../data/quizzes/topic08';
import { topic09Quiz } from '../data/quizzes/topic09';
import { WEATHER } from '../data/weather';
import { binaryEntropy, split, thresholds, type Row } from './dtree';
import { chi2Delta, majorityCorrect, type CartNode } from './cart';
import { N_VALUES, NO, X, Y, YES } from '../data/playTennis';
import { CLASSES, TEST, TEST_TOKENS, argmaxTweet } from '../data/tweetModel';
import { categoricalScore, fitCategorical, posterior } from './nb';
import {
  type Answers,
  type Part,
  type Quiz,
  gradePart,
  isAnswered,
  parseNumber,
  partId,
  quizParts,
  scoreQuiz,
  scoreSkills,
  weakestSkill,
} from './quiz';

/* The quiz engine (ported from the Data Structures site), the structure of every quiz, and the
   topic 08 answers recomputed from the same engine and data the page uses. */

const mc: Part = { kind: 'mc', question: 'q', points: 4, options: ['a', 'b', 'c'], answer: 1 };
const multi: Part = { kind: 'multi', question: 'q', points: 3, options: ['a', 'b', 'c'], answer: [0, 2] };
const rows: Part = {
  kind: 'rows',
  question: 'q',
  points: 4,
  options: ['x', 'y'],
  rows: [
    { label: 'r1', answer: 0 },
    { label: 'r2', answer: 1 },
    { label: 'r3', answer: 0 },
    { label: 'r4', answer: 1 },
  ],
};
const num: Part = { kind: 'num', question: 'q', points: 2, answer: 6 };
const seq: Part = { kind: 'seq', question: 'q', points: 5, tokens: ['1', '3', '4', '7'], answer: ['7', '4', '1'] };

const allCorrect = (quiz: Quiz): Answers =>
  Object.fromEntries(
    quizParts(quiz).map(({ id, part }) => {
      switch (part.kind) {
        case 'mc':
          return [id, part.answer];
        case 'multi':
          return [id, part.answer];
        case 'rows':
          return [id, Object.fromEntries(part.rows.map((row, i) => [i, row.answer]))];
        case 'num':
          return [id, String(part.answer)];
        case 'seq':
          return [id, part.answer];
      }
    }),
  );

describe('grading one part', () => {
  it('scores a single choice all or nothing', () => {
    expect(gradePart(mc, 1)).toMatchObject({ got: 4, correct: true, answered: true });
    expect(gradePart(mc, 0)).toMatchObject({ got: 0, correct: false, answered: true });
    expect(gradePart(mc, undefined)).toMatchObject({ got: 0, answered: false });
  });

  it('wants the exact set for select-all, in any order', () => {
    expect(gradePart(multi, [2, 0]).got).toBe(3);
    expect(gradePart(multi, [0]).got).toBe(0);
    expect(gradePart(multi, [0, 1, 2]).got).toBe(0);
  });

  it('gives rows partial credit per row', () => {
    expect(gradePart(rows, { 0: 0, 1: 1, 2: 0, 3: 1 })).toMatchObject({ got: 4, correct: true, rowsRight: 4 });
    expect(gradePart(rows, { 0: 0, 1: 0, 2: 0, 3: 1 })).toMatchObject({ got: 3, correct: false, rowsRight: 3 });
    expect(gradePart(rows, {})).toMatchObject({ got: 0, answered: false, rowsRight: 0 });
  });

  it('accepts a decimal comma and rejects anything but a number', () => {
    expect(parseNumber('6')).toBe(6);
    expect(parseNumber(' 2,5 ')).toBe(2.5);
    expect(parseNumber('−3')).toBe(-3);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('six')).toBeNull();
    expect(parseNumber('6 pt')).toBeNull();
    expect(gradePart(num, '6').got).toBe(2);
    expect(gradePart(num, '6.0').got).toBe(2);
    expect(gradePart(num, '7').got).toBe(0);
  });

  it('honours a tolerance when the part asks for one', () => {
    const loose: Part = { ...num, kind: 'num', answer: 2.5, tolerance: 0.1 };
    expect(gradePart(loose, '2,55').got).toBe(2);
    expect(gradePart(loose, '2,8').got).toBe(0);
  });

  it('wants the sequence in order and complete', () => {
    expect(gradePart(seq, ['7', '4', '1']).got).toBe(5);
    expect(gradePart(seq, ['7', '1', '4']).got).toBe(0);
    expect(gradePart(seq, ['7', '4']).got).toBe(0);
    expect(isAnswered(seq, [])).toBe(false);
  });

  it('counts a part answered only once every row has a choice', () => {
    expect(isAnswered(rows, { 0: 0, 1: 1, 2: 0 })).toBe(false);
    expect(isAnswered(rows, { 0: 0, 1: 1, 2: 0, 3: 1 })).toBe(true);
    expect(isAnswered(num, ' ')).toBe(false);
  });
});

describe.each([['topic 08', topic08Quiz], ['topic 09', topic09Quiz]])('the %s quiz', (_name, quiz) => {
  it('gives every task a known skill and at least one part', () => {
    const ids = new Set(quiz.skills.map((s) => s.id));
    for (const task of quiz.tasks) {
      expect(ids.has(task.skill), task.id).toBe(true);
      expect(task.parts.length, task.id).toBeGreaterThan(0);
      expect(task.explain.length, task.id).toBeGreaterThan(0);
    }
  });

  it('keeps task and part ids unique', () => {
    const tasks = quiz.tasks.map((t) => t.id);
    const parts = quizParts(quiz).map((p) => p.id);
    expect(new Set(tasks).size).toBe(tasks.length);
    expect(new Set(parts).size).toBe(parts.length);
  });

  it('points at answers that exist', () => {
    for (const { id, part } of quizParts(quiz)) {
      expect(part.points, id).toBeGreaterThan(0);
      if (part.kind === 'mc') expect(part.options[part.answer], id).toBeDefined();
      if (part.kind === 'multi') {
        expect(part.answer.length, id).toBeGreaterThan(0);
        for (const i of part.answer) expect(part.options[i], id).toBeDefined();
      }
      if (part.kind === 'rows') for (const row of part.rows) expect(part.options[row.answer], row.label).toBeDefined();
      if (part.kind === 'seq') for (const token of part.answer) expect(part.tokens, id).toContain(token);
    }
  });

  it('uses every skill it declares', () => {
    const used = new Set(quiz.tasks.map((t) => t.skill));
    for (const skill of quiz.skills) expect(used.has(skill.id), skill.id).toBe(true);
  });

  it('scores a full sheet as full marks and an empty one as zero', () => {
    const full = scoreQuiz(quiz, allCorrect(quiz));
    expect(full.got).toBe(full.max);
    expect(full.answered).toBe(full.total);
    expect(weakestSkill(scoreSkills(quiz, allCorrect(quiz)))).toBeNull();

    const empty = scoreQuiz(quiz, {});
    expect(empty.got).toBe(0);
    expect(empty.answered).toBe(0);
    expect(empty.max).toBe(full.max);
  });

  it('names the skill with the lowest share as the weakest', () => {
    // blank every answer of a task that is the only one of its skill: that skill drops to zero
    const answers = allCorrect(quiz);
    const dropped = quiz.tasks.find((t) => quiz.tasks.filter((u) => u.skill === t.skill).length === 1)!;
    dropped.parts.forEach((_, i) => delete answers[partId(dropped.id, i)]);
    expect(weakestSkill(scoreSkills(quiz, answers))!.skill.id).toBe(dropped.skill);
  });

  it('splits the points across skills without losing any', () => {
    const skills = scoreSkills(quiz, allCorrect(quiz));
    const total = scoreQuiz(quiz, {});
    expect(skills.reduce((sum, s) => sum + s.max, 0)).toBe(total.max);
  });
});

const part = (taskId: string, index: number) => topic08Quiz.tasks.find((t) => t.id === taskId)!.parts[index];
const numPart = (taskId: string, index: number) => {
  const p = part(taskId, index);
  if (p.kind !== 'num') throw new Error(`${taskId}.${index} is ${p.kind}`);
  return p;
};
const accepts = (taskId: string, index: number, value: number) => gradePart(numPart(taskId, index), String(value)).correct;

describe('the topic 08 answers agree with the engine', () => {
  it('the base rate', () => {
    const value = (0.01 * 0.9) / (0.01 * 0.9 + 0.99 * 0.05);
    expect(accepts('base-rate', 0, value)).toBe(true);
    const rows = part('base-rate', 2);
    if (rows.kind !== 'rows') throw new Error('base-rate.2 is not rows');
    expect(rows.rows[0].answer).toBe(0.01 * 0.9 > 0.99 * 0.05 ? 0 : 1); // MAP weighs by the prior
    expect(rows.rows[1].answer).toBe(0.9 > 0.05 ? 0 : 1); // ML does not
  });

  it('the parameter counts', () => {
    expect(numPart('parameters', 0).answer).toBe(2 ** 10 - 1);
    expect(numPart('parameters', 1).answer).toBe(2 * 10 + 1);
  });

  it('PlayTennis by hand: ⟨Rain, Hot, High, Weak⟩', () => {
    const raw = fitCategorical(X, Y, 2, N_VALUES, () => 0);
    const day = [2, 0, 0, 0];
    expect(accepts('by-hand', 0, Math.exp(raw.logLik[YES][0][2]))).toBe(true);
    expect(accepts('by-hand', 1, Math.exp(categoricalScore(raw, day)[YES]))).toBe(true);
    expect(accepts('by-hand', 2, posterior(categoricalScore(raw, day))[NO])).toBe(true);
  });

  it('the overcast day: vetoed without smoothing, 1/8 with Laplace', () => {
    const day = [1, 0, 0, 1];
    const raw = fitCategorical(X, Y, 2, N_VALUES, () => 0);
    expect(categoricalScore(raw, day)[NO]).toBe(-Infinity);
    expect(posterior(categoricalScore(raw, day))[YES]).toBe(1);
    const laplace = fitCategorical(X, Y, 2, N_VALUES, (K) => K);
    expect(accepts('zero', 1, Math.exp(laplace.logLik[NO][0][1]))).toBe(true);
  });

  it('the m-estimate of P(Strong | no) with p = 1/2, m = 4', () => {
    const m4 = fitCategorical(X, Y, 2, N_VALUES, () => 4);
    expect(accepts('m-estimate', 0, Math.exp(m4.logLik[NO][3][1]))).toBe(true);
  });

  it('400 words at 0.01 underflow to exactly 0', () => {
    let v = 1;
    for (let i = 0; i < 400; i++) v *= 0.01;
    expect(v).toBe(0);
  });

  it('the tweet counts, baseline and neutral recall', () => {
    const counts = CLASSES.map((_, c) => TEST.filter(([, y]) => y === c).length);
    expect(counts).toEqual([1835, 620, 473]);
    expect(numPart('tweets', 0).answer).toBe(2 * 50000);
    expect(accepts('tweets', 1, counts[0] / TEST.length)).toBe(true);
    const toks = TEST_TOKENS();
    const neutral = TEST.map((t, i) => i).filter((i) => TEST[i][1] === 1);
    const row = [0, 1, 2].map((p) => neutral.filter((i) => argmaxTweet(toks[i]) === p).length);
    expect(row).toEqual([354, 220, 46]);
    expect(accepts('tweets', 2, row[1] / neutral.length)).toBe(true);
  });

  it('one vote with three values, then with the "?" filled in', () => {
    // a categorical feature, smoothed: (count + alpha) / (N_c + alpha * K)
    const smoothed = (count: number, n: number, k: number, alpha = 1) => (count + alpha) / (n + alpha * k);
    expect(accepts('categorical', 0, smoothed(10, 120, 3))).toBe(true);
    expect(accepts('categorical', 1, smoothed(80 + 10, 120, 2))).toBe(true);
  });
});

const part09 = (taskId: string, index: number) => topic09Quiz.tasks.find((t) => t.id === taskId)!.parts[index];
const accepts09 = (taskId: string, index: number, value: number) => {
  const p = part09(taskId, index);
  if (p.kind !== 'num') throw new Error(`${taskId}.${index} is ${p.kind}`);
  return gradePart(p, String(value)).correct;
};
const rowsOf = (spec: [string, number, number][]): Row[] =>
  spec.flatMap(([value, yes, no]) => [...Array(yes).fill({ A: value, c: 'yes' }), ...Array(no).fill({ A: value, c: 'no' })]);
const leaf = (neg: number, pos: number): CartNode => ({ leaf: true, label: pos > neg ? 1 : 0, counts: [neg, pos] });
const test = (a: [number, number], b: [number, number]): Extract<CartNode, { leaf: false }> => ({
  leaf: false, feature: 0, threshold: 0, counts: [a[0] + b[0], a[1] + b[1]], left: leaf(...a), right: leaf(...b),
});

describe('the topic 09 answers agree with the engine', () => {
  it('entropy and gain', () => {
    expect(accepts09('entropy', 0, binaryEntropy(6 / 8))).toBe(true);
    expect(accepts09('gain', 0, split(rowsOf([['l', 3, 1], ['r', 1, 3]]), 'A', 'c').gain)).toBe(true);
    expect(split(WEATHER, 'temperature', 'play').gain).toBeCloseTo(0.0292, 4);
  });

  it('the threshold sweep: three boundary midpoints, the best at 70.5', () => {
    const ts = thresholds([64, 65, 68, 69, 70, 71, 72], ['yes', 'no', 'yes', 'yes', 'yes', 'no', 'no']);
    expect(ts).toHaveLength(6);
    expect(accepts09('threshold', 0, ts.filter((t) => t.boundary).length)).toBe(true);
    const best = ts.reduce((a, b) => (b.gain > a.gain ? b : a));
    expect(accepts09('threshold', 1, best.t)).toBe(true);
  });

  it('a missing humidity as its own value raises the gain to 0.1691', () => {
    expect(WEATHER[8]).toMatchObject({ outlook: 'sunny', temperature: 'cool', wind: 'weak', play: 'yes' });
    const holed = WEATHER.map((r, i) => (i === 8 ? { ...r, humidity: '?' } : r));
    expect(split(WEATHER, 'humidity', 'play').gain).toBeCloseTo(0.1518, 4);
    expect(accepts09('missing', 0, split(holed, 'humidity', 'play').gain)).toBe(true);
  });

  it('χ²: keep 5/1 against 1/5, collapse 4/2 against 2/4', () => {
    const strong = chi2Delta(test([1, 5], [5, 1]));
    const weak = chi2Delta(test([2, 4], [4, 2]));
    expect(accepts09('chi2', 0, strong)).toBe(true);
    const rows = part09('chi2', 1);
    if (rows.kind !== 'rows') throw new Error('chi2.1 is not rows');
    expect(rows.rows.map((r) => r.answer)).toEqual([strong >= 3.841 ? 0 : 1, weak >= 3.841 ? 0 : 1]);
  });

  it('weakest link, majority vote and one round of AdaBoost', () => {
    expect(accepts09('post-pruning', 1, (0.05 - 0.02) / (3 - 1))).toBe(true);
    expect(accepts09('vote', 0, majorityCorrect(5, 0.75))).toBe(true);
    const error = 0.2, factor = error / (1 - error);
    expect(accepts09('adaboost', 0, factor)).toBe(true);
    expect(accepts09('adaboost', 1, error / (error + (1 - error) * factor))).toBe(true);
    expect(accepts09('adaboost', 2, 0.5 * Math.log((1 - error) / error))).toBe(true);
  });
});
