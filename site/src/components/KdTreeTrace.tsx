import { useMemo, useState } from 'react';
import { KdTree, type KdEvent, type Neighbour, type Vec } from '../lib/knn';
import { pair } from '../data/wineData';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* A kd-tree, built and searched step by step (the same algorithm as the notebook's KDTree).
   Build: every node splits its box at the median of the points inside, on the feature with the
   widest spread. Search: measure the node's point, go to the query's side first, and on the way
   back skip the other side whenever the splitting line is farther away than the k-th best so far. */

const SIX = { points: [[2, 3], [5, 4], [9, 6], [4, 7], [8, 1], [7, 2]] as Vec[], names: 'ABCDEF', box: [0, 10, 0, 8], query: [3, 4] as Vec };
const WINE = (() => {
  const p = pair('flavanoids', 'color_intensity');
  const xs = p.train.map((v) => v[0]), ys = p.train.map((v) => v[1]);
  return { points: p.train, names: '', box: [Math.min(...xs) - 0.3, Math.max(...xs) + 0.3, Math.min(...ys) - 0.3, Math.max(...ys) + 0.3], query: [0.4, 0.3] as Vec };
})();
const DATA = { six: SIX, wine: WINE };
type DataKey = keyof typeof DATA;
const S = 340;
const r2 = (v: number) => Math.round(v * 100) / 100;
const nth = (n: number) => (n === 1 ? 'best' : `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'} best`);

type BuildStep = { built: number };
type SearchStep = { event: KdEvent | null; measured: number[]; best: Neighbour[]; pruned: number[]; current: number | null; done: boolean };

export default function KdTreeTrace() {
  const [dataKey, setDataKey] = useState<DataKey>('six');
  const [phase, setPhase] = useState<'build' | 'search'>('search');
  const [k, setK] = useState(1);
  const [query, setQuery] = useState<Vec>(SIX.query);
  const d = DATA[dataKey];
  const tree = useMemo(() => new KdTree(d.points), [dataKey]);
  const [x0, x1, y0, y1] = d.box;
  const sx = (x: number) => r2(((Math.max(x0, Math.min(x1, x)) - x0) / (x1 - x0)) * S);
  const sy = (y: number) => r2(S - ((Math.max(y0, Math.min(y1, y)) - y0) / (y1 - y0)) * S);
  const label = (i: number) => (d.names ? d.names[i] : `#${i + 1}`);

  const buildSteps = useMemo<BuildStep[]>(() => tree.built.map((_, i) => ({ built: i })), [tree]);
  const searchSteps = useMemo<SearchStep[]>(() => {
    const events: KdEvent[] = [];
    const result = tree.query(query, k, events);
    const out: SearchStep[] = [{ event: null, measured: [], best: [], pruned: [], current: null, done: false }];
    let measured: number[] = [], best: Neighbour[] = [], pruned: number[] = [];
    for (const e of events) {
      if (e.kind === 'visit') { measured = [...measured, e.point]; best = e.best; }
      if (e.kind === 'prune') pruned = [...pruned, e.side === 'left' ? tree.left[e.node] : tree.right[e.node]];
      out.push({ event: e, measured, best, pruned, current: e.kind === 'visit' ? e.point : tree.point[e.node], done: false });
    }
    out.push({ event: null, measured, best: result, pruned, current: null, done: true });
    return out;
  }, [tree, query, k]);
  const steps = phase === 'build' ? buildSteps : searchSteps;
  const st = useStepper<BuildStep | SearchStep>(steps, phase === 'build' ? 1000 : 1100);

  const boxOf = (node: number) => tree.built.find((b) => b.node === node)!.box;
  const splitLine = (node: number, cls: string) => {
    const [lo, hi] = boxOf(node), i = tree.point[node], a = tree.axis[node], v = d.points[i][a];
    if (tree.left[node] < 0 && tree.right[node] < 0) return null; // a leaf splits nothing
    return a === 0
      ? <line key={`s${node}`} x1={sx(v)} x2={sx(v)} y1={sy(Math.max(lo[1], y0))} y2={sy(Math.min(hi[1], y1))} className={cls} />
      : <line key={`s${node}`} x1={sx(Math.max(lo[0], x0))} x2={sx(Math.min(hi[0], x1))} y1={sy(v)} y2={sy(v)} className={cls} />;
  };
  const rect = (node: number, cls: string) => {
    const [lo, hi] = boxOf(node);
    const ax = sx(Math.max(lo[0], x0)), bx = sx(Math.min(hi[0], x1)), ay = sy(Math.min(hi[1], y1)), by = sy(Math.max(lo[1], y0));
    return <rect key={`r${cls}${node}`} x={ax} y={ay} width={r2(bx - ax)} height={r2(by - ay)} className={cls} />;
  };

  let message = '', shown: React.ReactNode[] = [], highlight = new Set<number>(), bestSet = new Set<number>(), current: number | null = null, prunedPts = new Set<number>();
  if (phase === 'build') {
    const s = st.step as BuildStep, node = tree.built[s.built].node, i = tree.point[node], a = tree.axis[node];
    const inBox = tree.subtree(node).length;
    shown = tree.built.slice(0, s.built + 1).map((b) => splitLine(b.node, b.node === node ? 'kd-split new' : 'kd-split'));
    current = i;
    message = inBox === 1
      ? `${label(i)} is alone in its box: a leaf.`
      : `Node ${s.built + 1}: the ${inBox} points in this box spread most along ${a === 0 ? (dataKey === 'six' ? 'x' : 'flavanoids') : (dataKey === 'six' ? 'y' : 'colour intensity')}, so split there, at the median ${label(i)} (${d.points[i][a].toFixed(2)}). Those below go left, those above go right.`;
  } else {
    const s = st.step as SearchStep;
    shown = tree.built.map((b) => splitLine(b.node, 'kd-split'));
    highlight = new Set(s.measured);
    bestSet = new Set(s.best.map(([, i]) => i));
    current = s.current;
    prunedPts = new Set(s.pruned.flatMap((n) => tree.subtree(n)));
    const e = s.event, worst = (w: number) => (w === Infinity ? 'none yet' : w.toFixed(2));
    if (!e) message = s.done
      ? `Done: the ${k} nearest ${k === 1 ? 'is' : 'are'} ${s.best.map(([dist, i]) => `${label(i)} (${dist.toFixed(2)})`).join(', ')}, after measuring ${s.measured.length} of ${d.points.length} distances.`
      : `Search for the ${k} nearest to the query (black). Click anywhere to move it.`;
    else if (e.kind === 'visit') message = `Measure ${label(e.point)}: distance ${e.distance.toFixed(2)}. The ${k} best so far end at ${worst(e.worst)}.`;
    else if (e.kind === 'descend') message = `The query is on the ${e.side} of ${label(tree.point[e.node])}'s split: search that side first.`;
    else if (e.kind === 'cross') message = `Back at ${label(tree.point[e.node])}: its split is ${Math.abs(e.diff).toFixed(2)} away, within the ${nth(k)} (${worst(e.worst)}), so the other side could hold something closer. Search it.`;
    else message = `Back at ${label(tree.point[e.node])}: its split is ${Math.abs(e.diff).toFixed(2)} away, farther than the ${nth(k)} (${e.worst.toFixed(2)}). Nothing on the other side can get in: skip all ${tree.subtree(e.side === 'left' ? tree.left[e.node] : tree.right[e.node]).length} points there.`;
  }

  const pick = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (phase !== 'search') return;
    const b = ev.currentTarget.getBoundingClientRect();
    setQuery([x0 + ((ev.clientX - b.left) / b.width) * (x1 - x0), y0 + (1 - (ev.clientY - b.top) / b.height) * (y1 - y0)]);
  };
  const s = st.step as SearchStep;

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(st)}>
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Points">
          <button type="button" role="radio" aria-checked={dataKey === 'six'} onClick={() => { setDataKey('six'); setQuery(SIX.query); setK(1); }}>six points (README)</button>
          <button type="button" role="radio" aria-checked={dataKey === 'wine'} onClick={() => { setDataKey('wine'); setQuery(WINE.query); setK(5); }}>142 wines (2 features)</button>
        </div>
        <div className="segmented" role="radiogroup" aria-label="Phase">
          <button type="button" role="radio" aria-checked={phase === 'build'} onClick={() => setPhase('build')}>build</button>
          <button type="button" role="radio" aria-checked={phase === 'search'} onClick={() => setPhase('search')}>search</button>
        </div>
        {phase === 'search' && <label className="param">k = <b>{k}</b><input type="range" min={1} max={dataKey === 'six' ? 4 : 15} value={k} onChange={(e) => setK(Number(e.target.value))} aria-label="k" /></label>}
      </div>
      <StepControls stepper={st} label={phase === 'build' ? 'Build' : 'Search'} />
      <p className={`now${phase === 'search' && s.done ? ' goal' : ''}`}>{message}</p>
      <div className="knn-body">
        <svg className={`plane${phase === 'search' ? ' clickable' : ''}`} viewBox={`0 0 ${S} ${S}`} onPointerDown={pick} role="img" aria-label="kd-tree splits and the search">
          {phase === 'search' && s.pruned.map((n) => rect(n, 'kd-pruned'))}
          {phase === 'build' && rect(tree.built[(st.step as BuildStep).built].node, 'kd-region')}
          {shown}
          {d.points.map((v, i) => (
            <g key={i}>
              <circle cx={sx(v[0])} cy={sy(v[1])} r={dataKey === 'six' ? 6 : 3.6}
                className={`kd-pt${bestSet.has(i) && phase === 'search' ? ' best' : highlight.has(i) ? ' measured' : ''}${current === i ? ' current' : ''}`}
                opacity={prunedPts.has(i) ? 0.35 : 1} />
              {d.names && <text x={sx(v[0]) + 8} y={sy(v[1]) - 7} className="kd-label">{d.names[i]}</text>}
            </g>
          ))}
          {phase === 'search' && <circle cx={sx(query[0])} cy={sy(query[1])} r={6} className="query" />}
        </svg>
        <div>
          {phase === 'search' ? (
            <>
              <p className="stats">
                <span>distances measured <b>{s.measured.length}</b> of {d.points.length}</span>
                <span>skipped <b>{prunedPts.size}</b></span>
              </p>
              <ul className="legend">
                <li><svg viewBox="0 0 10 10"><circle cx={5} cy={5} r={4} className="kd-pt measured" /></svg>measured</li>
                <li><svg viewBox="0 0 10 10"><circle cx={5} cy={5} r={4} className="kd-pt best" /></svg>among the {k} best so far</li>
                <li><svg viewBox="0 0 10 10"><rect width={10} height={10} className="kd-pruned" /></svg>a box proved irrelevant</li>
              </ul>
              <p className="muted small-text">
                The rule that makes the skipping safe: every point beyond a split differs from the query by at least the distance to
                that line in one coordinate, and no distance is smaller than one coordinate's difference. So if the line is already
                farther than the {nth(k)} so far, so is everything behind it.
              </p>
            </>
          ) : (
            <p className="muted small-text">
              Each split puts the median of its box on the line, so both halves get the same number of points and the tree stays
              balanced: {d.points.length} points, {Math.ceil(Math.log2(d.points.length + 1))} levels. The shaded rectangle is the box being split.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
