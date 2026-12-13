import { regions, type CartNode, type Point } from '../lib/cart';

/* The unit square as a tree carves it: one shaded rectangle per leaf, the points on top. Shared by the
   pruning widgets. `outline` draws dashed boxes (the node under judgement); `dim` fades points. */

const S = 300;
type Box = { x0: number; x1: number; y0: number; y1: number };

export function RegionPlot({ tree, points, outline = [], dim, dashedLeaf, label }: {
  tree: CartNode;
  points: Point[];
  outline?: Box[];
  dim?: (p: Point) => boolean;
  /** Leaves to draw with a dashed border, e.g. the ones stopped by a pre-pruning limit. */
  dashedLeaf?: (leaf: Extract<CartNode, { leaf: true }>) => boolean;
  label: string;
}) {
  const leafBoxes = regions(tree);
  const leafNodes: Extract<CartNode, { leaf: true }>[] = [];
  const walk = (n: CartNode): void => { if (n.leaf) leafNodes.push(n); else { walk(n.left); walk(n.right); } };
  walk(tree);
  return (
    <svg className="regions" viewBox={`0 0 ${S} ${S}`} role="img" aria-label={label}>
      {leafBoxes.map((r, i) => (
        <rect key={i} x={r.x0 * S} y={(1 - r.y1) * S} width={(r.x1 - r.x0) * S} height={(r.y1 - r.y0) * S}
          className={`rg-cell c${r.label}${dashedLeaf?.(leafNodes[i]) ? ' limited' : ''}`} />
      ))}
      {points.map((p, i) => <circle key={i} cx={p[0] * S} cy={(1 - p[1]) * S} r={3.6} className={`rg-pt c${p[2]}${dim?.(p) ? ' dim' : ''}`} />)}
      {outline.map((b, i) => <rect key={`o${i}`} x={b.x0 * S} y={(1 - b.y1) * S} width={(b.x1 - b.x0) * S} height={(b.y1 - b.y0) * S} className="rg-focus" />)}
    </svg>
  );
}
