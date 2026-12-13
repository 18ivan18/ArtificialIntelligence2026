import { describe, expect, it } from 'vitest';
import { accuracy, assignFolds, classify, confusion, fitLine, fitPredict, fitScaler, KdTree, minkowski, nearest, type KdEvent, type Vec } from './knn';
import wine from '../data/wine.json';
import ref from './__fixtures__/knn.json';

/* The site's kNN against scikit-learn and the notebook (scripts/knn_reference.py). scikit-learn
   breaks a tied vote towards the smallest label, so the comparisons use tie: 'smallest'; the
   widgets use the homework's rule, the tied class with the nearest member. */

const X = wine.X as Vec[], y = wine.y;
const Xtr = wine.train.map((i) => X[i]), ytr = wine.train.map((i) => y[i]);
const Xte = wine.test.map((i) => X[i]), yte = wine.test.map((i) => y[i]);
const sk = { tie: 'smallest' as const };
const close = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

describe('kNN matches scikit-learn on the wine data', () => {
  it('raw against standardised, all thirteen features, k = 5', () => {
    for (const [label, scale] of [['raw', false], ['standardised', true]] as const) {
      const r = (ref.scaling as Record<string, { train: number; test: number }>)[label];
      expect(accuracy(ytr, fitPredict(Xtr, ytr, Xtr, 5, 3, { ...sk, scale }).map((p) => p.label))).toBe(r.train);
      expect(accuracy(yte, fitPredict(Xtr, ytr, Xte, 5, 3, { ...sk, scale }).map((p) => p.label))).toBe(r.test);
    }
  });

  it("10-fold CV with the notebook's folds: every fold's score, for every k", () => {
    for (const row of ref.cv) {
      ref.foldsOfTrain.forEach((testPos, f) => {
        const inTest = new Set(testPos);
        const trainPos = Xtr.map((_, i) => i).filter((i) => !inTest.has(i));
        const pred = fitPredict(trainPos.map((i) => Xtr[i]), trainPos.map((i) => ytr[i]), testPos.map((i) => Xtr[i]), row.k, 3, sk);
        expect(accuracy(testPos.map((i) => ytr[i]), pred.map((p) => p.label))).toBeCloseTo(row.folds[f], 12);
      });
      expect(accuracy(yte, fitPredict(Xtr, ytr, Xte, row.k, 3, sk).map((p) => p.label))).toBeCloseTo(row.test, 12);
    }
  });

  for (const [name, pair] of [['flavanoids / colour', ref.pairExplorer], ['flavanoids / proline', ref.pairScaling]] as const) {
    it(`two features (${name}): the vote shares of every test bottle, every odd k, raw and standardised`, () => {
      const A = Xtr.map((r) => pair.cols.map((c) => r[c])), B = Xte.map((r) => pair.cols.map((c) => r[c]));
      for (const [label, scale] of [['standardised', true], ['raw', false]] as const) {
        for (const row of (pair as unknown as Record<string, { k: number; test: number; proba: number[][] }[]>)[label]) {
          const pred = fitPredict(A, ytr, B, row.k, 3, { ...sk, scale });
          pred.forEach((p, i) => expect(close(p.votes, row.proba[i])).toBe(true));
          expect(accuracy(yte, pred.map((p) => p.label))).toBeCloseTo(row.test, 12);
        }
      }
    });
  }

  it('the imbalanced example: the same vote shares, and precision = recall = 0.8', () => {
    const r = ref.rare, Xr = r.subset.map((i) => X[i]), yr = r.subset.map((i) => (y[i] === 2 ? 1 : 0));
    const pred = fitPredict(r.train.map((i) => Xr[i]), r.train.map((i) => yr[i]), r.test.map((i) => Xr[i]), 5, 2, sk);
    pred.forEach((p, i) => expect(p.votes[1]).toBeCloseTo(r.votes[i], 9));
    const m = confusion(r.truth, pred.map((p) => p.label));
    const want = [r.standardised.accuracy, r.standardised.precision, r.standardised.recall, r.standardised.f1];
    [m.accuracy, m.precision, m.recall, m.f1].forEach((v, i) => expect(v).toBeCloseTo(want[i], 12)); // F1 differs from scikit-learn's in the last bit
  });
});

describe('the pieces', () => {
  it('Minkowski: Manhattan, Euclidean, Chebyshev', () => {
    expect(minkowski([0, 0], [3, 4], 1)).toBe(7);
    expect(minkowski([0, 0], [3, 4], 2)).toBe(5);
    expect(minkowski([0, 0], [3, 4], Infinity)).toBe(4);
  });

  it('a tie goes to the tied class with the nearest member, not to the single nearest point', () => {
    // C nearest, then A, A, B, B: votes A 2, B 2, C 1 -> A
    expect(classify([[1], [2], [3], [4], [5]], [2, 0, 0, 1, 1], [0], 5, 3).label).toBe(0);
    expect(classify([[1], [4], [5], [2], [3]], [2, 0, 0, 1, 1], [0], 5, 3).label).toBe(1);
    expect(classify([[1], [4], [5], [2], [3]], [2, 0, 0, 1, 1], [0], 5, 3, { tie: 'smallest' }).label).toBe(0);
  });

  it('stratified folds keep the class proportions; every example is tested exactly once', () => {
    const folds = assignFolds(ytr, 10, 1, true);
    for (let f = 0; f < 10; f++) {
      const counts = [0, 1, 2].map((c) => ytr.filter((l, i) => l === c && folds[i] === f).length);
      [0, 1, 2].forEach((c) => expect(Math.abs(counts[c] - ytr.filter((l) => l === c).length / 10)).toBeLessThan(1));
    }
    expect(new Set(assignFolds(ytr, 10, 1, false))).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));
  });

  it('standardising uses population statistics and the training rows only', () => {
    const s = fitScaler([[1, 10], [3, 30]]);
    expect(s.mean).toEqual([2, 20]);
    expect(s.sd).toEqual([1, 10]);
    expect(s.apply([5, 0])).toEqual([3, -2]);
  });

  it('the least-squares line', () => {
    const { w0, w1 } = fitLine([0, 1, 2, 3], [1, 3, 5, 7]);
    expect([w0, w1]).toEqual([1, 2]);
  });
});

describe("the kd-tree matches the notebook's KDTree", () => {
  it('the same neighbours and the same number of distances measured, query by query', () => {
    const c = ref.kdCases, tree = new KdTree(c.points as Vec[]);
    let n = 0;
    c.queries.forEach((q) => {
      for (const k of [1, 5, 12]) {
        const want = c.answers[n++];
        expect(want.k).toBe(k);
        expect(tree.query(q, k).map(([, i]) => i)).toEqual(want.indices);
        expect(tree.computed).toBe(want.computed);
      }
    });
  });

  it('returns exactly what brute force does on the wine data, ties included', () => {
    const s = fitScaler(Xtr), Z = Xtr.map(s.apply), tree = new KdTree(Z);
    for (const q of Xte.map(s.apply)) for (const k of [1, 3, 7, 20]) expect(tree.query(q, k)).toEqual(nearest(Z, q, k));
    const grid: Vec[] = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) grid.push([i, j], [i, j]); // every point twice
    const g = new KdTree(grid);
    for (const q of [[2, 2], [2.5, 2.5], [0, 5]]) for (const k of [1, 4, 9]) expect(g.query(q, k)).toEqual(nearest(grid, q, k));
  });

  it('the README example: four distances, the right subtree never entered', () => {
    const pts = [[2, 3], [5, 4], [9, 6], [4, 7], [8, 1], [7, 2]];
    const t = new KdTree(pts), events: KdEvent[] = [];
    expect(t.query([3, 4], 1, events)[0][1]).toBe(0); // A
    expect(t.computed).toBe(4);
    expect(t.point[t.root]).toBe(5); // F
    expect(events.filter((e) => e.kind === 'prune').map((e) => t.point[e.node])).toEqual([5]);
  });
});
