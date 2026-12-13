import { describe, expect, it } from 'vitest';
import { argmax, categoricalScore, fitCategorical, posterior, type Vec } from './nb';
import { LECTURE_DAY, N_VALUES, X, Y } from '../data/playTennis';
import { DOCS_PER_CLASS, N_K, TEXT_J, TEXT_MODEL, VOCABULARY as TOY_VOCABULARY } from '../data/textToy';
import { CLASSES, TEST, TEST_TOKENS, VOCABULARY, scoreTweet, tweetModel } from '../data/tweetModel';
import ref from './__fixtures__/nb.json';

/* The site's naive Bayes against scikit-learn and the notebook (scripts/nb_reference.py). */

const close = (a: Vec, b: Vec, tol = 1e-9): boolean => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < tol);

describe('PlayTennis, categorical naive Bayes', () => {
  const t = ref.tennis;
  const raw = fitCategorical(X, Y, 2, N_VALUES, () => 0);
  const laplace = fitCategorical(X, Y, 2, N_VALUES, (K) => K);

  it('the site\'s rows are the CSV\'s rows', () => {
    expect(X).toEqual(t.X);
    expect(Y).toEqual(t.y);
  });

  for (const alpha of [1, 0.5, 2]) {
    it(`m = ${alpha}·K, p = 1/K is CategoricalNB with alpha = ${alpha}, on all 36 possible days`, () => {
      const m = fitCategorical(X, Y, 2, N_VALUES, (K) => alpha * K);
      t.days.forEach((d, i) => expect(close(categoricalScore(m, d), (t.jll as Record<string, Vec[]>)[String(alpha)][i], 1e-12)).toBe(true));
    });
  }

  it("the lecture's day ⟨Sunny, Cool, High, Strong⟩: 0.0053 against 0.0206, so no, with 0.795", () => {
    const [no, yes] = categoricalScore(raw, LECTURE_DAY).map(Math.exp);
    expect(yes).toBeCloseTo(0.0053, 4);
    expect(no).toBeCloseTo(0.0206, 4);
    expect(posterior(categoricalScore(raw, LECTURE_DAY))[0]).toBeCloseTo(0.795, 3);
  });

  it('with Mild instead of Cool, as the lecture notes print it: 0.0071 against 0.0411, still no', () => {
    const [no, yes] = categoricalScore(raw, [0, 1, 0, 1]).map(Math.exp);
    expect(yes).toBeCloseTo(0.0071, 4);
    expect(no).toBeCloseTo(0.0411, 4);
  });

  it('⟨Overcast, Hot, High, Strong⟩: no is impossible without smoothing, 0.436 with Laplace', () => {
    const day = [1, 0, 0, 1];
    expect(categoricalScore(raw, day)[0]).toBe(-Infinity);
    expect(posterior(categoricalScore(raw, day))[1]).toBe(1);
    expect(posterior(categoricalScore(laplace, day))[0]).toBeCloseTo(0.436, 3);
  });

  it('a missing attribute is left out of the sum', () => {
    const full = categoricalScore(laplace, LECTURE_DAY), skip = categoricalScore(laplace, [0, 2, 0, -1]);
    [0, 1].forEach((c) => expect(skip[c]).toBeCloseTo(full[c] - laplace.logLik[c][3][1], 12));
  });
});

describe('the five-document text example', () => {
  it('counts what the page says: 14 words, n = 11 and 8, P(learning | interesting) = 4/25', () => {
    expect(TOY_VOCABULARY).toHaveLength(14);
    expect(TEXT_J.map((t) => t.length)).toEqual([11, 8]);
    expect(DOCS_PER_CLASS).toEqual([3, 2]);
    const k = TOY_VOCABULARY.indexOf('learning');
    expect(N_K[0][k]).toBe(3);
    expect(Math.exp(TEXT_MODEL.logLik[0][k])).toBeCloseTo(4 / 25, 12);
    expect(Math.exp(TEXT_MODEL.logLik[1][k])).toBeCloseTo(1 / 22, 12);
    expect(Math.exp(TEXT_MODEL.logPrior[0])).toBeCloseTo(3 / 5, 12);
  });
});

describe('the airline tweets', () => {
  const t = ref.tweets;
  const model = tweetModel(1);

  it('the vocabulary CountVectorizer built', () => expect(VOCABULARY.length).toBe(t.vocabularySize));

  it("the tokenizer matches CountVectorizer's analyzer on all 2,928 test tweets", () => {
    const toks = TEST_TOKENS();
    t.tokens.forEach((want, i) => expect(toks[i].map((x) => x.word).join(' ')).toBe(want));
  });

  it("the same joint log likelihood and prediction for every test tweet, and the notebook's 0.7582", () => {
    const toks = TEST_TOKENS();
    let right = 0;
    toks.forEach((tk, i) => {
      const s = scoreTweet(model, tk);
      expect(close(s, t.jll[i], 1e-8)).toBe(true);
      expect(argmax(s)).toBe(t.predicted[i]);
      if (argmax(s) === TEST[i][1]) right++;
    });
    expect(right / TEST.length).toBeCloseTo(t.accuracy, 12);
  });

  it('the per-class recall the page quotes', () => {
    const toks = TEST_TOKENS();
    CLASSES.forEach((name, c) => {
      const mine = TEST.map((_, i) => i).filter((i) => TEST[i][1] === c);
      const right = mine.filter((i) => argmax(scoreTweet(model, toks[i])) === c).length;
      expect(right / mine.length).toBeCloseTo((t.recall as Record<string, number>)[name], 12);
    });
  });
});
