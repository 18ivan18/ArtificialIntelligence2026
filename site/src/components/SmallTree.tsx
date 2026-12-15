import type { KeyboardEvent, ReactElement } from 'react';
import { SMALL_TREE, kidsOf, majority, type CountNode, type Day } from '../lib/pruneTree';

/* The small pruning tree, drawn as a tree. Every node keeps the place it has in the full tree, so a
   branch that is cut simply disappears and a leaf stands where its test was. */

const SLOT = 112, ROW = 92, BOX = { w: 98, h: 44 }, TOP = 8;
const WIDTH = SLOT * 6;

const PLACE = new Map<string, { x: number; y: number }>();
let slot = 0;
(function place(n: CountNode, depth: number): number {
  const xs = kidsOf(n).map(([, k]) => place(k, depth + 1));
  const x = xs.length ? (xs[0] + xs.at(-1)!) / 2 : SLOT * (slot++ + 0.5);
  PLACE.set(n.id, { x, y: TOP + ROW * depth });
  return x;
})(SMALL_TREE, 0);

interface Props {
  tree: CountNode;
  /** The test being judged: it and everything below it stay bright, the rest fades. */
  judged?: string;
  /** Validation days, drawn under the leaf they fall into. */
  days?: Day[];
  /** Mark the days whose leaf gives the wrong answer. */
  marked?: boolean;
  /** Makes the boxes clickable, with one of them selected. */
  picked?: string;
  onPick?: (id: string) => void;
  label: string;
}

export function SmallTree({ tree, judged, days = [], marked = false, picked, onPick, label }: Props): ReactElement {
  const draw = (n: CountNode, here: Day[], lit: boolean): ReactElement => {
    const { x, y } = PLACE.get(n.id)!;
    const on = lit || n.id === judged;
    const answer = majority(n);
    return (
      <g key={n.id}>
        {kidsOf(n).map(([value, k]) => {
          const to = PLACE.get(k.id)!;
          const mid = { x: (x + to.x) / 2, y: (y + BOX.h + to.y) / 2 };
          return (
            <g key={value} className={on ? '' : 'st-dim'}>
              <line className="st-edge" x1={x} y1={y + BOX.h} x2={to.x} y2={to.y} />
              <text className="st-value" x={mid.x} y={mid.y + 4}>{value}</text>
            </g>
          );
        })}
        <g className={`${on ? '' : 'st-dim'}${onPick ? ' st-pick' : ''}`}
          {...(onPick && {
            role: 'button', tabIndex: 0, 'aria-pressed': n.id === picked, 'aria-label': `${n.children ? n.test : `leaf ${n.id}`}: ${n.yes} yes, ${n.no} no`,
            onClick: () => onPick(n.id),
            onKeyDown: (e: KeyboardEvent<SVGGElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(n.id); } },
          })}>
          <rect className={`st-box ${n.children ? 'test' : answer}${n.id === judged || n.id === picked ? ' judged' : ''}`} x={x - BOX.w / 2} y={y} width={BOX.w} height={BOX.h} rx={n.children ? 8 : 22} />
          <text className="st-name" x={x} y={y + 18}>{n.children ? `${n.test}?` : `say ${answer}`}</text>
          <text className="st-counts" x={x} y={y + 34}>{n.yes} yes · {n.no} no</text>
          {!n.children && here.map((d, i) => {
            const cx = x + (i - (here.length - 1) / 2) * 19, cy = y + BOX.h + 16;
            return (
              <g key={i}>
                <circle className={`st-day ${d.play}`} cx={cx} cy={cy} r={8} />
                <text className="st-letter" x={cx} y={cy + 3.5}>{d.play === 'yes' ? 'Y' : 'N'}</text>
                {marked && on && <text className={`st-mark ${d.play === answer ? 'right' : 'wrong'}`} x={cx} y={cy + 24}>{d.play === answer ? '✓' : '✗'}</text>}
              </g>
            );
          })}
        </g>
        {kidsOf(n).map(([value, k]) => draw(k, here.filter((d) => d[n.test!] === value), on))}
      </g>
    );
  };
  const HEIGHT = TOP + ROW * 3 + BOX.h + (days.length ? 50 : 8);
  const drawn = draw(tree, days, judged === undefined);
  const find = (n: CountNode): CountNode | undefined => (n.id === judged ? n : kidsOf(n).map(([, k]) => find(k)).find(Boolean));
  const focus = judged === undefined ? undefined : find(tree);
  if (!focus) return <svg className="small-tree" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role={onPick ? 'group' : 'img'} aria-label={label}>{drawn}</svg>;
  // on a phone the whole tree is too small to read: show only the judged split, close up
  const spots: { x: number; y: number }[] = [];
  (function walk(n: CountNode) { spots.push(PLACE.get(n.id)!); kidsOf(n).forEach(([, k]) => walk(k)); })(focus);
  const x0 = Math.max(0, Math.min(...spots.map((s) => s.x)) - SLOT / 2), x1 = Math.min(WIDTH, Math.max(...spots.map((s) => s.x)) + SLOT / 2);
  const y0 = Math.min(...spots.map((s) => s.y)) - 6, y1 = Math.max(...spots.map((s) => s.y)) + BOX.h + (days.length ? 50 : 8);
  return (
    <>
      <svg className="small-tree st-whole" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>{drawn}</svg>
      <svg className="small-tree st-close" viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} role="img" aria-label={label}>{drawn}</svg>
    </>
  );
}
