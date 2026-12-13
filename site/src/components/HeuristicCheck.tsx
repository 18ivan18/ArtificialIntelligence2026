import type { Graph } from '../lib/graph';
import { runSearch } from '../lib/search';

/* h(n) next to the true remaining cost h*(n), for every city. Built at compile time from the same
   search engine (UCS gives h*), so it ships as a plain table with no JavaScript. */
export function HeuristicCheck({ graph }: { graph: Graph }) {
  const rows = Object.entries(graph.nodes)
    .filter(([id]) => id !== graph.goal)
    .map(([id, n]) => ({ id, h: n.h, hStar: runSearch(graph, id, { algorithm: 'ucs' }).cost! }))
    .sort((a, b) => a.h / a.hStar - b.h / b.hStar);

  return (
    <table className="data">
      <thead>
        <tr><th>city</th><th>h(n)</th><th>h*(n)</th><th>h / h*</th><th>admissible</th></tr>
      </thead>
      <tbody>
        {rows.map(({ id, h, hStar }) => (
          <tr key={id}>
            <td>{id}</td>
            <td>{h}</td>
            <td>{hStar}</td>
            <td>
              <span className="bar" style={{ width: `${(h / hStar) * 5}rem` }} />
              {(h / hStar).toFixed(2)}
            </td>
            <td>{h <= hStar ? '✓' : '✗'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
