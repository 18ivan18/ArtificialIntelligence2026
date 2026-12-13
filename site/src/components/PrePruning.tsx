import { useMemo, useState } from 'react';
import { accuracy, depthOf, growLimited, growTree, leaves, type CartNode, type Point, type StopReason } from '../lib/cart';
import data from '../data/dt2d.json';
import { RegionPlot } from './RegionPlot';

/* Pre-pruning: the README's three constants, N (maximum depth), K (minimum examples to split) and G
   (minimum information gain), as extra base cases of the builder. Every leaf remembers which rule made
   it, so you can see which limit is doing the work. */

const TRAIN = data.train as Point[], TEST = data.test as Point[];
const DEPTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, Infinity];
const REASONS: [StopReason, string][] = [['pure', 'pure'], ['depth', 'depth N'], ['minSplit', 'fewer than K'], ['minGain', 'gain below G']];
const root = growTree(TRAIN, 1) as Extract<CartNode, { leaf: false }>;
// The best gain at the root, for explaining why a plain G wipes out the whole tree.
const H = (a: number, b: number) => { const n = a + b; return [a, b].reduce((s, c) => (c ? s - (c / n) * Math.log2(c / n) : s), 0); };
const ROOT_GAIN = H(...root.counts) - [root.left, root.right].reduce((s, c) => s + ((c.counts[0] + c.counts[1]) / TRAIN.length) * H(...c.counts), 0);

export default function PrePruning() {
  const [di, setDi] = useState(DEPTHS.length - 1);
  const [K, setK] = useState(2);
  const [G, setG] = useState(0);
  const [weighted, setWeighted] = useState(false);
  const [show, setShow] = useState<'train' | 'test'>('train');
  const tree = useMemo(() => growLimited(TRAIN, { maxDepth: DEPTHS[di], minSplit: K, minGain: G, weightGain: weighted }), [di, K, G, weighted]);

  const counts = new Map<StopReason, number>();
  const walk = (n: CartNode): void => { if (n.leaf) counts.set(n.stop!, (counts.get(n.stop!) ?? 0) + 1); else { walk(n.left); walk(n.right); } };
  walk(tree);
  const gMax = 0.1;

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">N = <b>{DEPTHS[di] === Infinity ? '∞' : DEPTHS[di]}</b><input type="range" min={0} max={DEPTHS.length - 1} value={di} onChange={(e) => setDi(Number(e.target.value))} aria-label="Maximum depth N" /></label>
        <label className="param">K = <b>{K}</b><input type="range" min={2} max={80} value={K} onChange={(e) => setK(Number(e.target.value))} aria-label="Minimum examples K" /></label>
        <label className="param">G = <b>{G.toFixed(3)}</b><input type="range" min={0} max={gMax} step={0.001} value={Math.min(G, gMax)} onChange={(e) => setG(Number(e.target.value))} aria-label="Minimum gain G" /></label>
      </div>
      <div className="pg-options">
        <label className="param"><input type="checkbox" checked={weighted} onChange={(e) => { setWeighted(e.target.checked); setG(0); }} /> weigh the gain by the node's share of the examples (scikit-learn's min_impurity_decrease)</label>
        <div className="segmented" role="radiogroup" aria-label="Points shown">
          {(['train', 'test'] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={v === show} onClick={() => setShow(v)}>{v} points</button>)}
        </div>
      </div>
      <div className="regions-body">
        <RegionPlot tree={tree} points={show === 'train' ? TRAIN : TEST} dashedLeaf={(l) => l.stop !== 'pure'} label={`Pre-pruned tree with ${leaves(tree)} leaves`} />
        <div>
          <p className="stats">
            <span><b>{leaves(tree)}</b> {leaves(tree) === 1 ? 'leaf' : 'leaves'}, depth <b>{depthOf(tree)}</b></span>
            <span>train <b>{accuracy(tree, TRAIN).toFixed(3)}</b></span>
            <span>test <b>{accuracy(tree, TEST).toFixed(3)}</b></span>
          </p>
          <p className="muted small-text">Why each leaf stopped growing:</p>
          <ul className="stop-reasons">
            {REASONS.map(([r, text]) => <li key={r}><b>{counts.get(r) ?? 0}</b> {text}</li>)}
          </ul>
          <ul className="legend">
            <li><span className="swatch box" />a leaf stopped by a limit, not because it was pure</li>
          </ul>
          {tree.leaf && tree.stop === 'minGain' ? (
            <p className="now skip">
              No tree at all. The best first cut through a circle gains only {ROOT_GAIN.toFixed(3)} bits: the circle sits in the middle, so any single
              line leaves a mix on both sides. G judges each split on its own, exactly like the XOR case below.
            </p>
          ) : (
            <p className="muted small-text">
              {weighted
                ? 'Weighted, a split must be worth G bits over the whole training set: a tidy split of four points counts for 4/180 of its gain, so the noise is stopped and the big cuts survive.'
                : 'Plain gain treats a node of 4 points like the root: separating one flipped label from three others gains 0.81 bits, so G only bites at the top. Raise it past the root’s gain and the tree vanishes.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
