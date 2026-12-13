import { useMemo, useState } from 'react';
import type { Graph } from '../lib/graph';
import { hillClimb } from '../lib/linearMemory';
import { GraphView, type NodeState } from './GraphView';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* Hill climbing on the map (hill_climbing in the notebook): look at the neighbours, move to the one
   with the smallest h, stop when none is better. From Timisoara it walks into Mehadia and stops. */

export default function HillClimbMap({ graph, start: initial = 'Timisoara' }: { graph: Graph; start?: string }) {
  const [start, setStart] = useState(initial);
  const steps = useMemo(() => hillClimb(graph, start), [graph, start]);
  const s = useStepper(steps, 1100);
  const step = s.step;
  const visited = new Set(step.path);
  const nb = new Set((step.neighbours ?? []).map((n) => n.city));

  const nodeState = (id: string): NodeState => {
    if (id === step.current) return step.kind === 'ok' ? 'goal' : 'current';
    if (visited.has(id)) return 'closed';
    if (nb.has(id)) return 'frontier';
    return 'idle';
  };
  const pathEdges = step.path.slice(1).map((c, i) => [step.path[i], c] as [string, string]);

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(s)}>
      <div className="pg-options">
        <span className="rule">move to the neighbour with the smallest h, if it is smaller than here</span>
        <label className="param">
          from
          <select value={start} onChange={(e) => setStart(e.target.value)}>
            {Object.keys(graph.nodes).filter((id) => id !== graph.goal).sort().map((id) => <option key={id}>{id}</option>)}
          </select>
        </label>
      </div>
      <StepControls stepper={s} label="Hill climbing" />
      <div className="pg-body">
        <div className="pg-map">
          <GraphView graph={graph} nodeState={nodeState} pathEdges={pathEdges} marked={[start]} note={(id) => `h=${graph.nodes[id].h}`} onNodeClick={(id) => id !== graph.goal && setStart(id)} label={`Hill climbing from ${start}`} />
        </div>
        <div className="pg-side">
          <p className={`now ${step.kind === 'fail' ? 'fail' : step.kind === 'ok' ? 'goal' : ''}`}>{step.message}</p>
          {step.neighbours && (
            <div className="panel">
              <h4>Neighbours of {step.current} <span className="muted">· h here = {graph.nodes[step.current].h}</span></h4>
              <table className="frontier">
                <thead><tr><th>city</th><th>h</th><th /></tr></thead>
                <tbody>
                  {[...step.neighbours].sort((a, b) => a.h - b.h).map((n) => (
                    <tr key={n.city} className={n.city === step.best ? 'next' : ''}>
                      <td>{n.city}</td>
                      <td>{n.h}</td>
                      <td>{n.city === step.best ? (n.h < graph.nodes[step.current].h ? 'best, and better: move' : 'best, but not better: stop') : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small-text">Path so far: {step.path.join(' → ')} · {step.cost} miles · memory: one city</p>
        </div>
      </div>
    </div>
  );
}
