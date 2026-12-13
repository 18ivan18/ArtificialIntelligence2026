import { AUSTRALIA, AUSTRALIA_BORDERS, COLOURS } from '../lib/csp';

/* The map of Australia (the notebook's outlines) and its constraint graph, drawn from the same
   colouring. Shared by every Australia widget on the week 3 page. A region's colour is also written
   on it, so the state never depends on colour alone. */

const SHAPE: Record<string, [number, number][]> = {
  WA: [[-2, 0], [-2, 3], [0, 4.5], [1, 4], [1, 2], [1, 1]],
  NT: [[1, 4], [2, 5], [3, 4], [3, 2], [1, 2]],
  Q: [[3, 4], [3, 2], [3.5, 2], [3.5, 1.5], [5.5, 1.5], [4, 5]],
  SA: [[1, 2], [3.5, 2], [3.5, -1.5], [1, 1]],
  V: [[3.5, -1.5], [5.5, -1.5], [5.5, -0.5], [3.5, -0.5]],
  NSW: [[3.5, -0.5], [5.5, -0.5], [5.5, 1.5], [3.5, 1.5]],
  T: [[4, -2], [5, -2], [5, -3], [4, -3]],
};
const K = 34;
const px = ([x, y]: [number, number]) => [(x + 2.3) * K, (5.3 - y) * K] as const;
const centre = (r: string) => {
  const pts = SHAPE[r].map(px);
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length] as const;
};
const NODE: Record<string, [number, number]> = { WA: [40, 110], NT: [115, 45], SA: [130, 135], Q: [215, 55], NSW: [235, 135], V: [180, 200], T: [270, 205] };

export type EdgeState = 'ok' | 'clash' | 'arc' | 'tree' | 'cut' | 'off';
const colourClass = (c: number | undefined) => (c === undefined ? 'unset' : `col${c}`);
const regionIndex = (r: string) => AUSTRALIA.indexOf(r);

export interface ViewProps {
  colours: (number | undefined)[];
  /** Regions to outline, e.g. the variable being decided. */
  focus?: number[];
  /** Per border "A-B" (in AUSTRALIA_BORDERS order), how to draw it in the graph. */
  edge?: (a: number, b: number) => EdgeState;
  /** An arc X → Y to draw as an arrow on the graph. */
  arc?: [number, number];
  dimmed?: number[];
  onPick?: (region: number) => void;
  caption?: (region: number) => string | undefined;
}

const clashes = (colours: (number | undefined)[], a: number, b: number) => colours[a] !== undefined && colours[a] === colours[b];

export function AustraliaMap({ colours, focus = [], onPick, dimmed = [], caption }: ViewProps) {
  return (
    <svg className="au-map" viewBox="0 0 280 290" role="img" aria-label={`Map of Australia: ${AUSTRALIA.map((r, i) => `${r} ${colours[i] === undefined ? 'uncoloured' : COLOURS[colours[i]!]}`).join(', ')}`}>
      {AUSTRALIA.map((r, i) => {
        const bad = AUSTRALIA_BORDERS.some(([a, b]) => (a === r || b === r) && clashes(colours, regionIndex(a), regionIndex(b)));
        const [cx, cy] = centre(r);
        const sub = caption?.(i) ?? (colours[i] === undefined ? '' : COLOURS[colours[i]!]);
        return (
          <g key={r} className={`au-region ${colourClass(colours[i])}${bad ? ' bad' : ''}${focus.includes(i) ? ' focus' : ''}${dimmed.includes(i) ? ' dim' : ''}${onPick ? ' pickable' : ''}`}
            onClick={onPick ? () => onPick(i) : undefined} role={onPick ? 'button' : undefined} tabIndex={onPick ? 0 : undefined}
            onKeyDown={onPick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(i); } } : undefined}
            aria-label={onPick ? `${r}: ${colours[i] === undefined ? 'uncoloured' : COLOURS[colours[i]!]}, change colour` : undefined}>
            <polygon points={SHAPE[r].map((p) => px(p).join(',')).join(' ')} />
            <text x={cx} y={cy - (sub ? 4 : 0)} className="au-name">{r}</text>
            {sub && <text x={cx} y={cy + 10} className="au-sub">{sub}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function ConstraintGraph({ colours, focus = [], edge, arc, onPick, dimmed = [], caption }: ViewProps) {
  const arrow = arc && (() => {
    const [x1, y1] = NODE[AUSTRALIA[arc[0]]], [x2, y2] = NODE[AUSTRALIA[arc[1]]];
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    return { x1: x1 + ux * 20, y1: y1 + uy * 20, x2: x2 - ux * 24, y2: y2 - uy * 24 };
  })();
  return (
    <svg className="au-graph" viewBox="0 0 300 250" role="img" aria-label="Constraint graph: one node per region, one edge per shared border">
      <defs>
        <marker id="au-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" className="au-arrowhead" /></marker>
      </defs>
      {AUSTRALIA_BORDERS.map(([a, b]) => {
        const ia = regionIndex(a), ib = regionIndex(b);
        const state = edge?.(ia, ib) ?? (clashes(colours, ia, ib) ? 'clash' : 'ok');
        return <line key={`${a}-${b}`} x1={NODE[a][0]} y1={NODE[a][1]} x2={NODE[b][0]} y2={NODE[b][1]} className={`au-edge ${state}`} />;
      })}
      {arrow && <line {...arrow} className="au-arc" markerEnd="url(#au-arrow)" />}
      {AUSTRALIA.map((r, i) => {
        const sub = caption?.(i);
        return (
          <g key={r} className={`au-node ${colourClass(colours[i])}${focus.includes(i) ? ' focus' : ''}${dimmed.includes(i) ? ' dim' : ''}${onPick ? ' pickable' : ''}`} onClick={onPick ? () => onPick(i) : undefined}>
            <circle cx={NODE[r][0]} cy={NODE[r][1]} r={19} />
            <text x={NODE[r][0]} y={NODE[r][1]} className="au-name">{r}</text>
            {sub && <text x={NODE[r][0]} y={NODE[r][1] + 32} className="au-sub">{sub}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** Domains as chips: kept values plain, removed ones struck through with who removed them. */
export function DomainChips({ all, kept, removedBy, names, assigned }: { all: number[]; kept: number[]; removedBy?: (value: number) => string | undefined; names: (v: number) => string; assigned?: number }) {
  return (
    <span className="chips">
      {all.map((x) => {
        const on = kept.includes(x);
        const by = on ? undefined : removedBy?.(x);
        return (
          <span key={x} className={`chip${on ? '' : ' gone'}${assigned === x ? ' chosen' : ''}`} title={by ? `removed by ${by}` : undefined}>
            {names(x)}{by && <sub>{by}</sub>}
          </span>
        );
      })}
    </span>
  );
}
