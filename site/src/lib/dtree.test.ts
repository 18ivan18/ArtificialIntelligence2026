import { describe, expect, it } from 'vitest';
import { asDict, classify, entropy, gini, id3, split, thresholds, type Row } from './dtree';
import { accuracy, adaboost, boostPredict, ccpCrossValidate, ccpPath, chi2Prune, chi2Trace, CHI2_CRITICAL, growLimited, growTree, leaves, majorityCorrect, nodeAt, predict, reaching, reducedErrorPrune, type CartNode, type Point } from './cart';
import ref from './__fixtures__/dtree.json';
import data2d from '../data/dt2d.json';
import { WEATHER, WEATHER_NUMERIC } from '../data/weather';

const rows = ref.rows as Row[];
const ATTRS = ['outlook', 'temperature', 'humidity', 'wind'];

describe('ID3 matches 09_decision_trees.ipynb', () => {
  it("the site's data is the notebook's fourteen days, numeric versions included", () => {
    expect(WEATHER).toEqual(rows);
    expect(WEATHER_NUMERIC.humidity).toEqual(ref.numeric.humidity.values);
    expect(WEATHER_NUMERIC.temperature).toEqual(ref.numeric.temperature.values);
  });

  it('computes the same entropies', () => {
    expect(entropy(rows.map((r) => r.play))).toBeCloseTo(ref.rootEntropy, 12);
    expect(entropy(Array(5).fill('yes'))).toBe(ref.entropyExamples.pure);
    expect(entropy(['yes', 'no'])).toBeCloseTo(ref.entropyExamples.even, 12);
    expect(entropy(['a', 'b', 'c', 'd'])).toBeCloseTo(ref.entropyExamples.die4, 12);
    expect(entropy([...Array(99).fill('yes'), 'no'])).toBeCloseTo(ref.entropyExamples.skewed, 12);
  });

  it('builds the same tree', () => {
    expect(asDict(id3(rows, ATTRS, 'play').tree)).toEqual(ref.tree);
  });

  it('computes the same gains at every node, and picks the same attribute', () => {
    const steps = id3(rows, ATTRS, 'play').steps.filter((s) => s.kind === 'apply');
    expect(steps).toHaveLength(ref.nodes.length);
    steps.forEach((s, i) => {
      expect(s.path).toEqual(ref.nodes[i].path);
      expect(s.chosen).toBe(ref.nodes[i].best);
      for (const sp of s.splits!) expect(sp.gain).toBeCloseTo((ref.nodes[i].gains as Record<string, number>)[sp.attribute], 12);
    });
  });

  it('classifies all fourteen days correctly', () => {
    const { tree } = id3(rows, ATTRS, 'play');
    for (const r of rows) expect(classify(tree, r).label).toBe(r.play);
  });

  it('shows the multivalued trap: a day ID beats outlook on gain and, on 14 days, still on gain ratio', () => {
    const withDay = rows.map((r, i) => ({ ...r, day: `D${i + 1}` }));
    for (const a of [...ATTRS, 'day']) {
      const s = split(withDay, a, 'play');
      const e = (ref.dayAttribute as Record<string, { gain: number; gainRatio: number }>)[a];
      expect(s.gain).toBeCloseTo(e.gain, 12);
      expect(s.gainRatio).toBeCloseTo(e.gainRatio, 12);
    }
    expect(id3(withDay, [...ATTRS, 'day'], 'play').steps[1].chosen).toBe('day');
    expect(id3(withDay, [...ATTRS, 'day'], 'play', 'gainRatio').steps[1].chosen).toBe('day');
  });
});

describe('split points and XOR, with the notebook entropy', () => {
  it.each(['humidity', 'temperature'] as const)('gain of every threshold on %s', (name) => {
    const n = ref.numeric[name];
    const got = thresholds(n.values, rows.map((r) => r.play));
    expect(got.map((t) => t.t)).toEqual(n.gains.map(([t]) => t));
    got.forEach((t, i) => expect(t.gain).toBeCloseTo(n.gains[i][1], 12));
    // the best threshold is always at a class boundary
    const best = got.reduce((a, b) => (b.gain > a.gain ? b : a));
    expect(best.boundary).toBe(true);
  });

  it('humidity ≤ 82.5 is exactly the categorical high/normal split', () => {
    const best = thresholds(ref.numeric.humidity.values, rows.map((r) => r.play)).reduce((a, b) => (b.gain > a.gain ? b : a));
    expect(best.t).toBe(82.5);
    expect(best.gain).toBeCloseTo(split(rows, 'humidity', 'play').gain, 12);
  });

  it('XOR: no gain at the root, a full bit one level down', () => {
    const xor: Row[] = [];
    for (const A of ['0', '1']) for (const B of ['0', '1']) for (let k = 0; k < 2; k++) xor.push({ A, B, play: A !== B ? 'yes' : 'no' });
    expect(split(xor, 'A', 'play').gain).toBe(ref.xor.root.A);
    expect(split(xor, 'B', 'play').gain).toBe(ref.xor.root.B);
    for (const A of ['0', '1']) expect(split(xor.filter((r) => r.A === A), 'B', 'play').gain).toBe((ref.xor.afterA as Record<string, number>)[A]);
  });

  it('gini is 0 when pure and 0.5 at an even two-class split', () => {
    expect(gini(['a', 'a'])).toBe(0);
    expect(gini(['a', 'b'])).toBe(0.5);
  });
});

describe('2D trees match scikit-learn', () => {
  const train = data2d.train as Point[], test = data2d.test as Point[];
  for (const criterion of ['entropy', 'gini'] as const) {
    // Deep nodes hold a handful of points, and there both features can give exactly the same impurity
    // (the shallowest such tie is at depth 4). scikit-learn breaks those ties in a random feature order,
    // this tree takes feature 0: equally good on the training data, but a different boundary for test
    // points. So test accuracy must match only while no tie is involved (max depth ≤ 5); leaves and
    // training accuracy must match at every depth.
    it.each(ref.sklearn[criterion].map((r) => [r.depth ?? 'none', r] as const))(`${criterion}, max depth %s`, (_, r) => {
      const tree = growTree(train, r.depth ?? Infinity, criterion);
      expect([leaves(tree), accuracy(tree, train)]).toEqual([r.leaves, r.train]);
      if (r.depth !== null && r.depth <= 5) expect(accuracy(tree, test)).toBe(r.test);
    });
  }

  it('χ² pruning removes more as the significance level gets stricter, and helps on test data', () => {
    const full = growTree(train, Infinity);
    const pruned = CHI2_CRITICAL.map(([, c]) => chi2Prune(full, c));
    const counts = pruned.map(leaves);
    counts.forEach((c, i) => expect(c).toBeLessThanOrEqual(i ? counts[i - 1] : leaves(full)));
    expect(counts.at(-1)).toBeLessThan(leaves(full) / 4);
    // α = 0.01: a much smaller tree that is also better on unseen data
    const at01 = pruned[CHI2_CRITICAL.findIndex(([a]) => a === 0.01)];
    expect(leaves(at01)).toBeLessThan(leaves(full) / 2);
    expect(accuracy(at01, test)).toBeGreaterThan(accuracy(full, test));
  });
});

describe('pruning (README: pre-pruning N, K, G; reduced-error, χ² and cost-complexity post-pruning)', () => {
  const train = data2d.train as Point[], test = data2d.test as Point[];
  const full = growTree(train, Infinity);
  const sameTree = (a: CartNode, b: CartNode): boolean =>
    a.leaf ? b.leaf && a.label === b.label : !b.leaf && a.feature === b.feature && a.threshold === b.threshold && sameTree(a.left, b.left) && sameTree(a.right, b.right);

  it.each(ref.sklearnMinSplit.map((r) => [r.K, r] as const))('minimum examples K = %s matches min_samples_split', (K, r) => {
    const tree = growLimited(train, { minSplit: K });
    expect([leaves(tree), accuracy(tree, train)]).toEqual([r.leaves, r.train]);
  });

  it.each(ref.sklearnMinImpurity.map((r) => [r.G, r] as const))('size-weighted minimum gain G = %s matches min_impurity_decrease', (G, r) => {
    const tree = growLimited(train, { minGain: G, weightGain: true });
    expect([leaves(tree), accuracy(tree, train)]).toEqual([r.leaves, r.train]);
  });

  it('plain minimum gain is all or nothing here: the first cut through the circle gains under 0.07 bits', () => {
    expect(leaves(growLimited(train, { minGain: 0.05 }))).toBe(leaves(full));
    expect(leaves(growLimited(train, { minGain: 0.07 }))).toBe(1);
  });

  it('every pre-pruned leaf records why it stopped', () => {
    const tree = growLimited(train, { maxDepth: 4, minSplit: 20 });
    const reasons = new Set<string>();
    const walk = (n: CartNode): void => { if (n.leaf) reasons.add(n.stop!); else { walk(n.left); walk(n.right); } };
    walk(tree);
    expect([...reasons].sort()).toEqual(['depth', 'minSplit', 'pure']);
  });

  it('cost-complexity: the α sequence is exactly scikit-learn\'s cost_complexity_pruning_path', () => {
    const path = ccpPath(full, train.length, 'impurity');
    expect(path.length).toBe(ref.sklearnCcp.alphas.length);
    path.forEach((s, i) => {
      expect(s.alpha).toBeCloseTo(ref.sklearnCcp.alphas[i], 12);
      expect(s.cost).toBeCloseTo(ref.sklearnCcp.impurities[i], 12);
    });
  });

  it('cost-complexity with training error: nested trees, rising α, ending at the root', () => {
    const path = ccpPath(full, train.length, 'error');
    path.forEach((s, i) => { if (i) { expect(s.alpha).toBeGreaterThanOrEqual(path[i - 1].alpha); expect(leaves(s.tree)).toBeLessThan(leaves(path[i - 1].tree)); } });
    expect(path.at(-1)!.tree.leaf).toBe(true);
    // α chosen by cross-validation, never by the test set
    const cv = ccpCrossValidate(train, path.map((s) => s.alpha));
    const best = cv.indexOf(Math.max(...cv));
    expect(leaves(path[best].tree)).toBeLessThan(leaves(full) / 4);
    expect(accuracy(path[best].tree, test)).toBeGreaterThan(accuracy(full, test));
  });

  it('χ² trace ends in the same tree as chi2Prune, judging only tests over two leaves', () => {
    for (const [, c] of CHI2_CRITICAL) {
      const { tree, steps } = chi2Trace(full, c);
      expect(sameTree(tree, chi2Prune(full, c))).toBe(true);
      for (const st of steps) {
        const node = nodeAt(st.before, st.path);
        expect(!node.leaf && node.left.leaf && node.right.leaf).toBe(true);
        expect(st.collapse).toBe(st.detail.delta < c);
      }
    }
  });

  it('reduced-error: never worse on the validation set, and a much smaller tree', () => {
    const grow = train.slice(0, 120), validation = train.slice(120);
    const grown = growTree(grow, Infinity);
    const { tree, steps } = reducedErrorPrune(grown, validation);
    expect(accuracy(tree, validation)).toBeGreaterThanOrEqual(accuracy(grown, validation));
    expect(leaves(tree)).toBeLessThan(leaves(grown) / 2);
    for (const st of steps) {
      // the local comparison is the whole-tree comparison: points elsewhere are classified the same
      const here = reaching(grown, st.path, validation);
      expect(here.length).toBe(st.detail.reached);
      const whole = (t: CartNode) => validation.filter((p) => predict(t, p[0], p[1]) === p[2]).length;
      expect(whole(st.after) - whole(st.before)).toBe(st.collapse ? st.detail.leafCorrect - st.detail.subtreeCorrect : 0);
    }
  });
});

describe('ensembles', () => {
  it.each(Object.entries(ref.vote))('majority of %s independent 75%% voters', (K, p) => {
    expect(majorityCorrect(Number(K), 0.75)).toBeCloseTo(p, 12);
  });

  it('AdaBoost follows the README: weights stay normalised, misclassified examples gain weight', () => {
    const train = data2d.train as Point[];
    const rounds = adaboost(train, 20);
    expect(rounds.length).toBe(20);
    for (const r of rounds) {
      expect(r.error).toBeLessThan(0.5);
      expect(r.weightsAfter.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    }
    // the ensemble fits the training data better than its first stump
    const acc = (k: number) => train.filter((p) => boostPredict(rounds, k, p[0], p[1]) === p[2]).length / train.length;
    expect(acc(20)).toBeGreaterThan(acc(1));
  });
});
