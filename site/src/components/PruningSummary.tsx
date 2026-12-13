import {
  accuracy, ccpCrossValidate, ccpPath, chi2Prune, CHI2_CRITICAL, crossValidate, growLimited, growTree, leaves, pruneAtAlpha,
  reducedErrorPrune, type CartNode, type Limits, type Point,
} from '../lib/cart';
import data from '../data/dt2d.json';

/* Every pruning method on the circle data, each with its setting chosen by 5-fold cross-validation on the
   training set (reduced-error instead holds out 60 of the 180 points). The test set is scored once, at
   the end. Computed at build time; no client code. */

const TRAIN = data.train as Point[], TEST = data.test as Point[];

interface Row { method: string; setting: string; tree: CartNode; cv: number | null }

function bestOf<T>(options: T[], build: (o: T, pts: Point[]) => CartNode, show: (o: T) => string, method: string): Row {
  const scored = options.map((o) => ({ o, cv: crossValidate(TRAIN, (pts) => build(o, pts)), tree: build(o, TRAIN) }));
  // the highest CV; among ties, the smaller tree
  const best = scored.reduce((b, c) => (c.cv > b.cv + 1e-12 || (Math.abs(c.cv - b.cv) <= 1e-12 && leaves(c.tree) < leaves(b.tree)) ? c : b));
  return { method, setting: show(best.o), tree: best.tree, cv: best.cv };
}

function rows(): Row[] {
  const limited = (l: Limits) => (pts: Point[]) => growLimited(pts, l);
  const full = growTree(TRAIN, Infinity);
  const path = ccpPath(full, TRAIN.length, 'error');
  const ccpCv = ccpCrossValidate(TRAIN, path.map((s) => s.alpha));
  const ccpBest = ccpCv.reduce((b, c, i) => (c > ccpCv[b] + 1e-12 ? i : b), 0);
  return [
    { method: 'no pruning', setting: 'grown until every leaf is pure', tree: full, cv: crossValidate(TRAIN, limited({})) },
    bestOf([1, 2, 3, 4, 5, 6, 7, 8, 10, 12], (N, pts) => limited({ maxDepth: N })(pts), (N) => `N = ${N}`, 'maximum depth'),
    bestOf([2, 5, 10, 15, 20, 30, 40, 60, 80], (K, pts) => limited({ minSplit: K })(pts), (K) => `K = ${K}`, 'minimum examples'),
    bestOf([0, 0.002, 0.005, 0.01, 0.015, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1], (G, pts) => limited({ minGain: G, weightGain: true })(pts), (G) => `G = ${G}`, 'minimum gain, size-weighted'),
    { method: 'reduced-error', setting: 'grow on 120, validate on 60', tree: reducedErrorPrune(growTree(TRAIN.slice(0, 120), Infinity), TRAIN.slice(120)).tree, cv: null },
    bestOf(CHI2_CRITICAL, ([, c], pts) => chi2Prune(growTree(pts, Infinity), c), ([a]) => `α = ${a}`, 'χ² test'),
    { method: 'cost-complexity', setting: `α = ${path[ccpBest].alpha.toFixed(4)}`, tree: pruneAtAlpha(path, path[ccpBest].alpha), cv: ccpCv[ccpBest] },
  ];
}

export function PruningSummary() {
  const all = rows();
  const bestTest = Math.max(...all.map((r) => accuracy(r.tree, TEST)));
  return (
    <table>
      <thead>
        <tr><th>method</th><th>setting (chosen on training data)</th><th style={{ textAlign: 'right' }}>leaves</th><th style={{ textAlign: 'right' }}>CV</th><th style={{ textAlign: 'right' }}>test</th></tr>
      </thead>
      <tbody>
        {all.map((r) => {
          const t = accuracy(r.tree, TEST);
          return (
            <tr key={r.method}>
              <td>{r.method}</td>
              <td>{r.setting}</td>
              <td style={{ textAlign: 'right' }}>{leaves(r.tree)}</td>
              <td style={{ textAlign: 'right' }}>{r.cv === null ? '—' : r.cv.toFixed(3)}</td>
              <td style={{ textAlign: 'right' }}>{t === bestTest ? <b>{t.toFixed(3)}</b> : t.toFixed(3)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
