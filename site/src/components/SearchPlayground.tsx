import { useMemo, useState } from 'react';
import type { Graph } from '../lib/graph';
import { ALGORITHMS, fmt, runSearch, type AlgorithmId, type SearchConfig } from '../lib/search';
import { FrontierTable } from './FrontierTable';
import { GraphView, type NodeState } from './GraphView';
import { StepControls, stepperKeys } from './StepControls';
import { StepLog } from './StepLog';
import { useStepper } from './useStepper';

/* Step through any best-first search on a map. Pages choose which algorithms to offer, so the same
   widget serves "Greedy vs A*" as well as "what does W do". Click a city to start from there. */

export interface SearchPlaygroundProps {
  graph: Graph;
  algorithms?: AlgorithmId[];
  algorithm?: AlgorithmId;
  start?: string;
  weight?: number;
  beamWidth?: number;
  /** Frontier limit for memory-bounded A*. */
  limit?: number;
}

export default function SearchPlayground({
  graph,
  algorithms = ['ucs', 'greedy', 'astar', 'weighted', 'beam'],
  algorithm: initialAlgorithm = algorithms[0],
  start: initialStart = 'Arad',
  weight: initialWeight = 1.5,
  beamWidth: initialBeam = 2,
  limit: initialLimit = 2,
}: SearchPlaygroundProps) {
  const [algorithm, setAlgorithm] = useState(initialAlgorithm);
  const [start, setStart] = useState(initialStart);
  const [weight, setWeight] = useState(initialWeight);
  const [beamWidth, setBeamWidth] = useState(initialBeam);
  const [limit, setLimit] = useState(initialLimit);

  const cfg: SearchConfig = { algorithm, weight, beamWidth, limit };
  const result = useMemo(() => runSearch(graph, start, cfg), [graph, start, algorithm, weight, beamWidth, limit]);
  const optimal = useMemo(() => runSearch(graph, start, { algorithm: 'ucs' }).cost, [graph, start]);
  const s = useStepper(result.steps);
  const step = s.step;

  const frontierCities = new Set(step.frontier.map((e) => e.city));
  const closed = new Set(step.closed);
  const onPath = new Set(step.path ?? []);
  const nodeState = (id: string): NodeState => {
    if (onPath.has(id)) return 'path';
    if (step.current?.city === id && step.kind !== 'skip') return step.kind === 'goal' ? 'goal' : 'current';
    if (closed.has(id)) return 'closed';
    if (frontierCities.has(id)) return 'frontier';
    return 'idle';
  };
  const treeEdges = Object.entries(step.parents).filter(([c, p]) => c !== p) as [string, string][];
  const pathEdges = (step.path ?? []).slice(1).map((c, i) => [step.path![i], c] as [string, string]);
  const done = step.kind === 'goal' || step.kind === 'fail';

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(s)}>
      <div className="pg-options">
        {algorithms.length > 1 && (
          <div className="segmented" role="radiogroup" aria-label="Algorithm">
            {algorithms.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={id === algorithm} onClick={() => setAlgorithm(id)}>
                {ALGORITHMS[id].label}
              </button>
            ))}
          </div>
        )}
        <span className="rule">{ALGORITHMS[algorithm].rule}</span>
        {algorithm === 'weighted' && (
          <label className="param">
            W = <b>{weight.toFixed(1)}</b>
            <input type="range" min={1} max={5} step={0.1} value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
          </label>
        )}
        {algorithm === 'mbastar' && (
          <label className="param">
            limit = <b>{limit}</b>
            <input type="range" min={1} max={6} step={1} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
          </label>
        )}
        {algorithm === 'beam' && (
          <label className="param">
            k = <b>{beamWidth}</b>
            <input type="range" min={1} max={4} step={1} value={beamWidth} onChange={(e) => setBeamWidth(Number(e.target.value))} />
          </label>
        )}
        <label className="param">
          from
          <select value={start} onChange={(e) => setStart(e.target.value)}>
            {Object.keys(graph.nodes).filter((id) => id !== graph.goal).sort().map((id) => <option key={id}>{id}</option>)}
          </select>
          to <b>{graph.goal}</b>
        </label>
      </div>

      <StepControls stepper={s} label={ALGORITHMS[algorithm].label} />

      <div className="pg-body">
        <div className="pg-map">
          <GraphView
            graph={graph}
            nodeState={nodeState}
            treeEdges={treeEdges}
            pathEdges={pathEdges}
            marked={[start]}
            note={(id) => `h=${graph.nodes[id].h}`}
            onNodeClick={(id) => id !== graph.goal && setStart(id)}
            label={`Map of Romania, ${ALGORITHMS[algorithm].label} from ${start} to ${graph.goal}`}
          />
          <Legend />
        </div>
        <div className="pg-side">
          <p className={`now ${step.kind}`}>{step.message}</p>
          <FrontierTable graph={graph} frontier={step.frontier} closed={step.closed} pruned={step.pruned} cap={algorithm === 'beam' ? beamWidth : algorithm === 'mbastar' ? limit : undefined} />
          <StepLog messages={result.steps.slice(0, s.index + 1).map((x) => x.message)} kinds={result.steps.slice(0, s.index + 1).map((x) => x.kind)} />
        </div>
      </div>

      {done && <Verdict cost={result.cost} optimal={optimal} expansions={result.expansions} weight={algorithm === 'weighted' ? weight : null} />}
    </div>
  );
}

function Verdict({ cost, optimal, expansions, weight }: { cost: number | null; optimal: number | null; expansions: number; weight: number | null }) {
  if (cost === null) return <p className="verdict bad">No path found after {expansions} expansions.</p>;
  const ratio = optimal ? cost / optimal : 1;
  return (
    <p className={`verdict ${cost === optimal ? 'good' : 'warn'}`}>
      Cost <b>{cost}</b> after <b>{expansions}</b> expansions.{' '}
      {cost === optimal
        ? 'That is the optimal route.'
        : `The optimal route costs ${optimal}: this one is ${fmt((ratio - 1) * 100)}% worse.`}
      {weight !== null && ` The bound promises at most W × optimal = ${fmt(weight * optimal!)}.`}
    </p>
  );
}

function Legend() {
  const items: [NodeState, string][] = [['frontier', 'frontier'], ['current', 'expanding'], ['closed', 'expanded'], ['path', 'answer']];
  return (
    <ul className="legend" aria-label="Legend">
      {items.map(([state, text]) => (
        <li key={state}><svg viewBox="-10 -10 20 20" aria-hidden="true"><g className={`gv-node gv-${state}`}><circle r={7} /></g></svg>{text}</li>
      ))}
    </ul>
  );
}
