import type { Graph } from '../lib/graph';
import { fmt, type Entry } from '../lib/search';

/* The priority queue after the current step, in pop order. Copies of an already expanded city
   are greyed out: graph search will pop and skip them. Entries Beam Search just cut are struck. */
export function FrontierTable({ graph, frontier, closed, pruned, cap }: {
  graph: Graph;
  frontier: Entry[];
  closed: string[];
  pruned: Entry[];
  cap?: number;
}) {
  const done = new Set(closed);
  const rows = [...frontier.map((e) => ({ e, cut: false })), ...pruned.map((e) => ({ e, cut: true }))];
  return (
    <div className="panel">
      <h4>
        Frontier <span className="muted">· {frontier.length} {frontier.length === 1 ? 'entry' : 'entries'}{cap ? `, at most ${cap}` : ''}</span>
      </h4>
      {rows.length === 0 ? (
        <p className="muted">empty</p>
      ) : (
        <table className="frontier">
          <thead>
            <tr><th>city</th><th>g</th><th>h</th><th>f</th><th>via</th></tr>
          </thead>
          <tbody>
            {rows.map(({ e, cut }, i) => (
              <tr key={`${e.city}-${e.parent}-${e.g}-${cut}`} className={cut ? 'cut' : done.has(e.city) ? 'stale' : i === 0 ? 'next' : ''}>
                <td>{e.city}</td>
                <td>{fmt(e.g)}</td>
                <td>{graph.nodes[e.city].h}</td>
                <td><b>{fmt(e.f)}</b></td>
                <td>{e.parent === e.city ? '—' : e.parent}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
