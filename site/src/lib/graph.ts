/* Weighted undirected graphs with fixed positions, shared by every search widget. */

export interface GraphNode {
  /** Heuristic estimate to the goal the graph was built for. */
  h: number;
  /** Position in SVG user units (y grows downwards). */
  x: number;
  y: number;
  /** Which side of the node the name goes on (default above), to keep labels apart. */
  label?: 'n' | 's' | 'e' | 'w';
}

export type Road = readonly [from: string, to: string, cost: number];

export interface Graph {
  goal: string;
  nodes: Record<string, GraphNode>;
  roads: readonly Road[];
  /** Neighbours in the same order the notebook's make_graph builds them. */
  adj: Record<string, [string, number][]>;
}

export function makeGraph(goal: string, nodes: Record<string, GraphNode>, roads: readonly Road[]): Graph {
  const adj: Graph['adj'] = Object.fromEntries(Object.keys(nodes).map((id) => [id, []]));
  for (const [a, b, cost] of roads) {
    adj[a].push([b, cost]);
    adj[b].push([a, cost]);
  }
  return { goal, nodes, roads, adj };
}
