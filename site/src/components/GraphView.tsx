import type { Graph } from '../lib/graph';

/* Draws a weighted graph and colours it from a per-node state. Knows nothing about search:
   callers decide what each state means. Colours live in CSS (.gv-*), so dark mode just works. */

export type NodeState = 'idle' | 'frontier' | 'closed' | 'current' | 'goal' | 'path';

export interface GraphViewProps {
  graph: Graph;
  nodeState?: (id: string) => NodeState;
  /** Edges to emphasise, as unordered pairs (e.g. the search tree so far). */
  treeEdges?: [string, string][];
  /** Edges on the answer path; drawn on top of tree edges. */
  pathEdges?: [string, string][];
  /** Small second line under a node's name, e.g. "h=366". */
  note?: (id: string) => string | null;
  /** Ring drawn around these nodes (e.g. the start city). */
  marked?: string[];
  onNodeClick?: (id: string) => void;
  label: string;
}

const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const PAD = 50;

// Name and note positions for each label side, relative to the node centre.
const LABEL = {
  n: { name: { y: -14, textAnchor: 'middle' }, note: { y: -27, textAnchor: 'middle' } },
  s: { name: { y: 22, textAnchor: 'middle' }, note: { y: 35, textAnchor: 'middle' } },
  e: { name: { x: 13, y: -2, textAnchor: 'start' }, note: { x: 13, y: 11, textAnchor: 'start' } },
  w: { name: { x: -13, y: -2, textAnchor: 'end' }, note: { x: -13, y: 11, textAnchor: 'end' } },
} as const;

export function GraphView({ graph, nodeState = () => 'idle', treeEdges = [], pathEdges = [], note, marked = [], onNodeClick, label }: GraphViewProps) {
  const pts = Object.values(graph.nodes);
  // Room for labels: wide names on the left and right, two text lines above and below.
  const minX = Math.min(...pts.map((p) => p.x)) - PAD * 1.6;
  const minY = Math.min(...pts.map((p) => p.y)) - PAD * 0.8;
  const w = Math.max(...pts.map((p) => p.x)) - minX + PAD * 1.6;
  const h = Math.max(...pts.map((p) => p.y)) - minY + PAD * 0.9;
  const tree = new Set(treeEdges.map(([a, b]) => key(a, b)));
  const path = new Set(pathEdges.map(([a, b]) => key(a, b)));

  return (
    <svg className="graph-view" viewBox={`${minX} ${minY} ${w} ${h}`} role="img" aria-label={label}>
      {graph.roads.map(([a, b, cost]) => {
        const p = graph.nodes[a], q = graph.nodes[b], k = key(a, b);
        const cls = path.has(k) ? 'gv-edge on-path' : tree.has(k) ? 'gv-edge in-tree' : 'gv-edge';
        return (
          <g key={k} className={cls}>
            <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} />
            <text x={(p.x + q.x) / 2} y={(p.y + q.y) / 2} className="gv-cost">{cost}</text>
          </g>
        );
      })}
      {Object.entries(graph.nodes).map(([id, n]) => {
        const state = nodeState(id);
        const pos = LABEL[n.label ?? 'n'];
        const clickable = !!onNodeClick;
        const sub = note?.(id);
        return (
          <g
            key={id}
            className={`gv-node gv-${state}${id === graph.goal ? ' gv-target' : ''}${clickable ? ' gv-clickable' : ''}`}
            transform={`translate(${n.x},${n.y})`}
            onClick={clickable ? () => onNodeClick(id) : undefined}
            onKeyDown={clickable ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onNodeClick(id)) : undefined}
            tabIndex={clickable ? 0 : undefined}
            role={clickable ? 'button' : undefined}
            aria-label={clickable ? `Start from ${id}` : undefined}
          >
            {marked.includes(id) && <circle r={13} className="gv-mark" />}
            <circle r={8} />
            <text {...pos.name} className="gv-name">{id}</text>
            {sub && <text {...pos.note} className="gv-note">{sub}</text>}
          </g>
        );
      })}
    </svg>
  );
}
