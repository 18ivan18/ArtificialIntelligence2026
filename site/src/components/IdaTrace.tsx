import { useMemo, useState } from 'react';
import type { Graph } from '../lib/graph';
import { idaStar } from '../lib/linearMemory';
import { runSearch } from '../lib/search';
import { GraphView, type NodeState } from './GraphView';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* IDA* (ida_star in the notebook): depth-first search under an f-limit, restarted with a higher limit
   each round. The map shows this round only: the DFS stack, what it expanded, and what it cut off
   (with the f that exceeded the limit); the smallest of those becomes the next limit. */

export default function IdaTrace({ graph, start: initial = 'Arad' }: { graph: Graph; start?: string }) {
  const [start, setStart] = useState(initial);
  const steps = useMemo(() => idaStar(graph, start), [graph, start]);
  const astar = useMemo(() => runSearch(graph, start, { algorithm: 'astar' }).expansions, [graph, start]);
  const s = useStepper(steps, 450);
  const step = s.step;

  const stack = new Set(step.stack);
  const expanded = new Set(step.expandedThisRound);
  const nodeState = (id: string): NodeState => {
    if (step.result?.path.includes(id)) return 'path';
    if (id === step.current) return step.kind === 'drop' ? 'frontier' : 'current';
    if (stack.has(id)) return 'current';
    if (expanded.has(id)) return 'closed';
    if (id in step.pruned) return 'frontier';
    return 'idle';
  };
  const pathEdges = (step.result?.path ?? step.stack).slice(1).map((c, i, arr) => [(step.result?.path ?? step.stack)[i], c] as [string, string]);
  const limits = steps.filter((x) => x.kind === 'start').map((x) => x.limit);
  const nextLimit = Math.min(...Object.values(step.pruned));

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(s)}>
      <div className="pg-options">
        <span className="rule">DFS while f = g + h ≤ limit; next limit = smallest f cut off</span>
        <label className="param">
          from
          <select value={start} onChange={(e) => setStart(e.target.value)}>
            {Object.keys(graph.nodes).filter((id) => id !== graph.goal).sort().map((id) => <option key={id}>{id}</option>)}
          </select>
        </label>
      </div>
      <StepControls stepper={s} label="IDA*" />
      <div className="pg-body">
        <div className="pg-map">
          <GraphView
            graph={graph}
            nodeState={nodeState}
            pathEdges={pathEdges}
            marked={[start]}
            note={(id) => (id in step.pruned ? `f=${step.pruned[id]} cut` : `h=${graph.nodes[id].h}`)}
            onNodeClick={(id) => id !== graph.goal && setStart(id)}
            label={`IDA* from ${start}, round ${step.round}, limit ${step.limit}`}
          />
        </div>
        <div className="pg-side">
          <p className={`now ${step.kind === 'ok' ? 'goal' : step.kind === 'drop' ? 'skip' : ''}`}>{step.message}</p>
          <div className="panel">
            <h4>Rounds</h4>
            <ol className="ida-rounds">
              {limits.map((l, i) => (
                <li key={i} className={i + 1 === step.round ? 'on' : i + 1 < step.round ? 'done' : ''}>limit {l}</li>
              ))}
            </ol>
          </div>
          <div className="panel">
            <h4>Cut off this round <span className="muted">· the smallest becomes the next limit</span></h4>
            <p className="chips">
              {Object.entries(step.pruned).sort((a, b) => a[1] - b[1]).map(([c, f]) => (
                <span key={c} className={`chip${f === nextLimit ? ' min' : ''}`}>{c} {f}</span>
              ))}
              {!Object.keys(step.pruned).length && <span className="muted">nothing yet</span>}
            </p>
          </div>
          <p className="stats">
            <span>stack depth <b>{step.stack.length}</b></span>
            <span><b>{step.expansions}</b> expansions so far</span>
            <span>A* needs <b>{astar}</b></span>
          </p>
        </div>
      </div>
    </div>
  );
}
