import type { Tree } from '../lib/dtree';

/* A categorical decision tree, top-down: test nodes as boxes, branches labelled with their value,
   leaves as yes/no pills, '?' for subtrees not built yet. `path` highlights a route from the root. */

interface Placed {
  tree: Tree;
  x: number;
  y: number;
  /** The tests leading here. */
  path: [string, string][];
  children: { value: string; node: Placed }[];
}

const COL = 92, ROW = 78, TOP = 22;

function layout(tree: Tree, depth = 0, path: [string, string][] = [], next = { leaf: 0 }): Placed {
  if (typeof tree === 'string') return { tree, x: next.leaf++ * COL, y: TOP + depth * ROW, path, children: [] };
  const children = tree.branches.map(([value, sub]) => ({ value, node: layout(sub, depth + 1, [...path, [tree.attribute, value]], next) }));
  const x = (children[0].node.x + children[children.length - 1].node.x) / 2;
  return { tree, x, y: TOP + depth * ROW, path, children };
}

const same = (a: [string, string][], b: [string, string][]) => a.length === b.length && a.every(([x, y], i) => x === b[i][0] && y === b[i][1]);
const prefix = (a: [string, string][], b: [string, string][]) => a.length <= b.length && a.every(([x, y], i) => x === b[i][0] && y === b[i][1]);

export function TreeDiagram({ tree, path = [], current, label }: { tree: Tree; path?: [string, string][]; current?: [string, string][]; label: string }) {
  const root = layout(tree);
  const all: Placed[] = [];
  (function collect(p: Placed) { all.push(p); p.children.forEach((c) => collect(c.node)); })(root);
  const width = Math.max(...all.map((p) => p.x)) + COL, height = Math.max(...all.map((p) => p.y)) + 44;

  return (
    <svg className="tree-diagram" viewBox={`${-COL / 2} 0 ${width} ${height}`} role="img" aria-label={label} style={{ maxWidth: width * 1.25 }}>
      {all.flatMap((p) => p.children.map(({ value, node }) => {
        const on = prefix(node.path, path);
        return (
          <g key={`${node.path.map((s) => s.join('=')).join('/')}-edge`} className={`td-edge${on ? ' on' : ''}`}>
            <line x1={p.x} y1={p.y + 13} x2={node.x} y2={node.y - 13} />
            <text x={(p.x + node.x) / 2 + (node.x < p.x ? -4 : node.x > p.x ? 4 : 6)} y={(p.y + node.y) / 2 + 2} textAnchor={node.x < p.x ? 'end' : 'start'}>{value}</text>
          </g>
        );
      }))}
      {all.map((p) => {
        const key = p.path.map((s) => s.join('=')).join('/') || 'root';
        const on = prefix(p.path, path), here = current && same(p.path, current);
        if (typeof p.tree === 'string') {
          const pending = p.tree === '?';
          return (
            <g key={key} className={`td-leaf ${pending ? 'pending' : p.tree === 'yes' ? 'yes' : 'no'}${on ? ' on' : ''}${here ? ' here' : ''}`} transform={`translate(${p.x},${p.y})`}>
              <rect x={-24} y={-13} width={48} height={26} rx={13} />
              <text>{pending ? '…' : p.tree}</text>
            </g>
          );
        }
        return (
          <g key={key} className={`td-node${on ? ' on' : ''}${here ? ' here' : ''}`} transform={`translate(${p.x},${p.y})`}>
            <rect x={-42} y={-13} width={84} height={26} rx={6} />
            <text>{p.tree.attribute}</text>
          </g>
        );
      })}
    </svg>
  );
}
