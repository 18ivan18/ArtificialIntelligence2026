import { useMemo, useState } from 'react';
import type { Graph } from '../lib/graph';
import { rbfs } from '../lib/linearMemory';
import { GraphView, type NodeState } from './GraphView';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* RBFS (rbfs in the notebook): best-first on linear memory. The panel is the recursion stack: each
   frame is a city on the current path with its f-limit and its successors' f values. When a frame
   unwinds, the best f below it is backed up into the frame above, so a judged subtree is not
   re-explored blindly. */

const fmt = (x: number) => (Number.isFinite(x) ? String(x) : '∞');

export default function RbfsTrace({ graph, start: initial = 'Arad' }: { graph: Graph; start?: string }) {
  const [start, setStart] = useState(initial);
  const steps = useMemo(() => rbfs(graph, start), [graph, start]);
  const s = useStepper(steps, 1000);
  const step = s.step;

  const onPath = new Set(step.frames.map((f) => f.city));
  const top = step.frames[step.frames.length - 1];
  const options = new Map((top?.successors ?? []).map(([f, c]) => [c, f]));
  const nodeState = (id: string): NodeState => {
    if (step.result?.path.includes(id)) return 'path';
    if (id === step.current) return 'current';
    if (onPath.has(id)) return 'closed';
    if (options.has(id)) return 'frontier';
    return 'idle';
  };
  const path = step.result?.path ?? step.frames.map((f) => f.city);
  const pathEdges = path.slice(1).map((c, i) => [path[i], c] as [string, string]);

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(s)}>
      <div className="pg-options">
        <span className="rule">follow the best f; unwind when it exceeds the second-best alternative</span>
        <label className="param">
          from
          <select value={start} onChange={(e) => setStart(e.target.value)}>
            {Object.keys(graph.nodes).filter((id) => id !== graph.goal).sort().map((id) => <option key={id}>{id}</option>)}
          </select>
        </label>
      </div>
      <StepControls stepper={s} label="RBFS" />
      <div className="pg-body">
        <div className="pg-map">
          <GraphView
            graph={graph}
            nodeState={nodeState}
            pathEdges={pathEdges}
            marked={[start]}
            note={(id) => (options.has(id) ? `f=${options.get(id)}` : `h=${graph.nodes[id].h}`)}
            onNodeClick={(id) => id !== graph.goal && setStart(id)}
            label={`RBFS from ${start}`}
          />
        </div>
        <div className="pg-side">
          <p className={`now ${step.kind === 'ok' ? 'goal' : step.kind === 'drop' ? 'skip' : ''}`}>{step.message}</p>
          <div className="panel">
            <h4>Recursion stack <span className="muted">· all RBFS keeps in memory</span></h4>
            <ol className="rbfs-frames">
              {step.frames.map((fr, i) => (
                <li key={`${fr.city}-${i}`} className={i === step.frames.length - 1 ? 'top' : ''}>
                  <span className="rbfs-city">{fr.city}</span>
                  <span className="muted"> limit {fmt(fr.fLimit)}</span>
                  <span className="chips">
                    {fr.successors.map(([f, c], k) => (
                      <span key={c} className={`chip${k === 0 ? ' min' : ''}${f > fr.fLimit ? ' over' : ''}`}>{c} {fmt(f)}</span>
                    ))}
                  </span>
                </li>
              ))}
              {!step.frames.length && <li className="muted">empty</li>}
            </ol>
          </div>
          <p className="stats"><span><b>{step.expansions}</b> expansions</span><span>memory: <b>{step.frames.length}</b> frames</span></p>
        </div>
      </div>
    </div>
  );
}
