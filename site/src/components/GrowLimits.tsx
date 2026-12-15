import { useState, type ReactElement } from 'react';
import { DAY_ATTRIBUTES, NEW_DAYS, SIXTY_DAYS } from '../data/sixtyDays';
import { answerOf, gainFor, growDays, leavesOf, saysOf, stopOf, type DayLimits, type GrownNode, type Stop } from '../lib/growDays';

/* Pre-pruning on the sixty days. The full tree is always drawn; branches a limit stops from growing
   are only ghosts, and the box where growth stopped says which limit did it. */

const FULL = growDays(SIXTY_DAYS, DAY_ATTRIBUTES);
const TOTAL = SIXTY_DAYS.length;
const FREE: DayLimits = { N: 4, K: 2, G: 0, weighted: false };
const SLOT = 62, ROW = 74, TEST_W = 98, LEAF_W = 56, H = 40;

const PLACE = new Map<string, { x: number; y: number }>();
let slot = 0;
(function place(n: GrownNode): number {
  const xs = n.kids.map(place);
  const x = xs.length ? (xs[0] + xs.at(-1)!) / 2 : SLOT * (slot++ + 0.5);
  PLACE.set(n.id, { x, y: 14 + ROW * n.depth });
  return x;
})(FULL);
const WIDTH = slot * SLOT, HEIGHT = 14 + ROW * 4 + H + 6;

const WHY: Record<Exclude<Stop, 'done'>, string> = { N: 'too deep', K: 'too few days', G: 'too little gain' };

export default function GrowLimits() {
  const [limits, setLimits] = useState<DayLimits>(FREE);
  const set = (change: Partial<DayLimits>) => setLimits({ ...limits, ...change });
  const { N, K, G, weighted } = limits;
  const ends = leavesOf(FULL, TOTAL, limits);
  const right = (rows: typeof SIXTY_DAYS) => rows.filter((r) => answerOf(FULL, r, TOTAL, limits) === r.play).length;
  const stopped = (s: Stop) => ends.filter((e) => e.stop === s).length;
  const free = N === 4 && K === 2 && G === 0;

  const draw = (n: GrownNode, ghost: boolean): ReactElement => {
    const { x, y } = PLACE.get(n.id)!;
    const stop = stopOf(n, TOTAL, limits);
    const isTest = ghost ? !!n.test : !stop;
    const w = n.test ? TEST_W : LEAF_W;
    const limit = !ghost && stop && stop !== 'done' ? stop : null;
    return (
      <g key={n.id}>
        {n.kids.map((k) => {
          const to = PLACE.get(k.id)!;
          return (
            <g key={k.id} className={ghost || stop ? 'gl-ghost' : ''}>
              <line className="st-edge" x1={x} y1={y + H} x2={to.x} y2={to.y} />
              <text className="st-value" x={x + (to.x - x) * 0.68} y={y + H + (to.y - y - H) * 0.68 + 2}>{k.value}</text>
            </g>
          );
        })}
        <g className={ghost ? 'gl-ghost' : ''}>
          <rect className={`st-box ${isTest ? 'test' : saysOf(n)}`} x={x - w / 2} y={y} width={w} height={H} rx={isTest ? 7 : 20} />
          <text className="st-name" x={x} y={y + 17}>{isTest ? `${n.test}?` : w === LEAF_W ? saysOf(n) : `say ${saysOf(n)}`}</text>
          <text className="st-counts" x={x} y={y + 32}>{w === LEAF_W ? `${n.yes} / ${n.no}` : `${n.yes} yes / ${n.no} no`}</text>
        </g>
        {limit && (
          <g>
            <circle className="gl-badge" cx={x + w / 2 - 4} cy={y} r={10} />
            <text className="gl-letter" x={x + w / 2 - 4} y={y + 4}>{limit}</text>
          </g>
        )}
        {n.kids.map((k) => draw(k, ghost || stop !== null))}
      </g>
    );
  };

  const list = (n: GrownNode): ReactElement => {
    const stop = stopOf(n, TOTAL, limits);
    return (
      <li key={n.id}>
        {n.value && <>{n.value}: </>}
        {stop ? <span className={`wd-cls ${saysOf(n)}`}>say {saysOf(n)}</span> : <b>{n.test}?</b>}{' '}
        <span className="muted">{n.yes} / {n.no}</span>
        {stop && stop !== 'done' && <span className="gl-tag">{stop}</span>}
        {!stop && <ul>{n.kids.map(list)}</ul>}
      </li>
    );
  };

  const presets: [string, Partial<DayLimits>][] = [['No limits', {}], ['N = 2', { N: 2 }], ['K = 18', { K: 18 }], ['G = 0.23', { G: 0.23 }]];
  return (
    <div className="playground">
      <div className="gl-knobs">
        <label><span><b>N</b> deepest level that may split: <b>{N === 4 ? 'no limit' : N}</b></span><input type="range" min={0} max={4} value={N} onChange={(e) => set({ N: Number(e.target.value) })} /></label>
        <label><span><b>K</b> days a box needs to split: <b>{K === 2 ? 'no limit' : K}</b></span><input type="range" min={2} max={30} value={K} onChange={(e) => set({ K: Number(e.target.value) })} /></label>
        <label><span><b>G</b> gain a split needs: <b>{G === 0 ? 'no limit' : `${G.toFixed(2)} bits`}</b></span><input type="range" min={0} max={0.32} step={0.01} value={G} onChange={(e) => set({ G: Number(e.target.value) })} /></label>
      </div>
      <div className="lt-buttons gl-presets">
        {presets.map(([label, p]) => <button key={label} type="button" className="btn small" onClick={() => setLimits({ ...FREE, ...p })}>{label}</button>)}
        <label className="param"><input type="checkbox" checked={weighted} onChange={(e) => set({ weighted: e.target.checked })} /> for G, count big boxes more</label>
      </div>
      <p className="re-question" aria-live="polite">
        <b>{ends.length} {ends.length === 1 ? 'leaf' : 'leaves'}</b>, {right(SIXTY_DAYS)} of {TOTAL} training days right, {right(NEW_DAYS)} of {NEW_DAYS.length} new days right
      </p>
      <svg className="small-tree gl-tree" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`The tree with ${ends.length} leaves; stopped branches are faded`}>{draw(FULL, false)}</svg>
      <ul className="gl-list">{list(FULL)}</ul>
      <p className="muted small-text">
        {free ? 'No limits: ID3 goes on until a leaf is pure or no question helps any more.'
          : (['N', 'K', 'G'] as const).filter(stopped).map((s) => `${stopped(s)} stopped by ${s} (${WHY[s]})`).join(', ').replace(/$/, '.').replace(/^\.$/, 'These limits stop nothing yet.')}
        {' '}<span className="gl-faded">Faded branches were never grown.</span> The two numbers are yes / no training days.
      </p>
      {ends.length === 1 && stopped('G') === 1 && (
        <p className="now skip">
          No tree at all. The root gains only {gainFor(FULL, TOTAL, weighted).toFixed(3)} bits{weighted ? '.' : ', less than some boxes of 3 days further down that gain 0.252. Tick “count big boxes more” and lower G to about 0.04.'}
        </p>
      )}
    </div>
  );
}
