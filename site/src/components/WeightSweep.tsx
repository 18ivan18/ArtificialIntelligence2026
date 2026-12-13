import type { Graph } from '../lib/graph';
import { fmt, runSearch } from '../lib/search';

/* The notebook's weighted A* sweep (cost and expansions per W), computed at build time. */
export function WeightSweep({ graph, start, weights }: { graph: Graph; start: string; weights: number[] }) {
  const optimal = runSearch(graph, start, { algorithm: 'ucs' }).cost!;
  return (
    <table className="data">
      <thead>
        <tr><th>W</th><th>cost</th><th>bound W × {optimal}</th><th>expanded</th><th>route</th></tr>
      </thead>
      <tbody>
        {weights.map((weight) => {
          const r = runSearch(graph, start, { algorithm: 'weighted', weight });
          return (
            <tr key={weight} className={r.cost === optimal ? '' : 'worse'}>
              <td>{weight.toFixed(1)}</td>
              <td>{r.cost}</td>
              <td>{fmt(weight * optimal)}</td>
              <td>{r.expansions}</td>
              <td>{r.path?.join(' → ')}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
