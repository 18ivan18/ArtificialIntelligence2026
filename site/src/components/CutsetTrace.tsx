import { useMemo, useState } from 'react';
import { australia, AUSTRALIA, COLOURS, cutsetSolve, type TreeStep } from '../lib/csp';
import { AustraliaMap, ConstraintGraph, DomainChips } from './AustraliaView';
import { StepControls, stepperKeys } from './StepControls';
import { useStepper } from './useStepper';

/* Cutset conditioning on Australia. SA is the cycle cutset: give it a value, remove that value from
   its neighbours, and what is left (WA–NT–Q–NSW–V, plus T on its own) is a tree. The tree algorithm
   then makes each arc parent → child consistent from the leaves up and assigns from the root down,
   with no backtracking. With two colours the backward pass empties a domain for every value of SA,
   which proves in linear time per value that the map cannot be coloured. */

const idx = (r: string) => AUSTRALIA.indexOf(r);
const SA = idx('SA');
const ORDER = ['WA', 'NT', 'Q', 'NSW', 'V', 'T'].map(idx);
const PARENT_OF: (number | null)[] = AUSTRALIA.map((r) => ({ NT: 'WA', Q: 'NT', NSW: 'Q', V: 'NSW' } as Record<string, string>)[r]).map((p) => (p ? idx(p) : null));
const TREE_EDGES = new Set(['WA-NT', 'NT-Q', 'Q-NSW', 'NSW-V'].flatMap((e) => { const [a, b] = e.split('-').map(idx); return [`${a}-${b}`, `${b}-${a}`]; }));

export default function CutsetTrace() {
  const [k, setK] = useState(3);
  const csp = useMemo(() => australia(AUSTRALIA, k), [k]);
  const steps = useMemo(() => [...cutsetSolve(csp, SA, ORDER, PARENT_OF)], [csp]);
  const st = useStepper(steps, 1300);
  const step = st.step;
  // the value SA has in this step: the latest 'condition' at or before it
  const cutValue = (steps.slice(0, st.index + 1).filter((s) => s.kind === 'condition').at(-1) as Extract<TreeStep, { kind: 'condition' }> | undefined)?.cutValue;
  const assignment = step.kind === 'assign' || step.kind === 'solved' ? step.assignment : AUSTRALIA.map((_, i) => (i === SA ? cutValue : undefined));
  const name = (v: number) => AUSTRALIA[v];
  const col = (x: number) => COLOURS[x];

  const message = (() => {
    switch (step.kind) {
      case 'condition': return `Condition on the cutset: SA = ${col(step.cutValue)}. Remove ${col(step.cutValue)} from SA's neighbours${step.removed.length ? '' : ' (nothing to remove)'}. Without SA, the graph is a tree: WA – NT – Q – NSW – V, and T alone.`;
      case 'revise': return `Backward pass, leaves first: make the arc ${name(step.parent)} → ${name(step.child)} consistent. ${step.removed.length ? `${step.removed.map(col).join(', ')} in ${name(step.parent)} has no partner in ${name(step.child)}: delete.` : `Every value of ${name(step.parent)} has a partner in ${name(step.child)}.`}`;
      case 'empty': return `${name(step.v)} has no values left, so SA = ${col(cutValue!)} cannot be completed, and we know it without any search. Try the next value of SA.`;
      case 'assign': return step.parent === null
        ? `Forward pass: ${name(step.v)} is a root; take any value left: ${col(step.value)}.`
        : `Forward pass: ${name(step.v)} takes a value consistent with its parent ${name(step.parent)}: ${col(step.value)}. The backward pass guarantees one exists.`;
      case 'solved': return `Solved without a single backtrack: one value of the cutset, two linear passes over the tree.`;
      case 'unsolvable': return `Every value of SA failed in the backward pass: no colouring with ${k} colours exists, proved with one backward pass per value of SA rather than by exhausting a search tree.`;
    }
  })();

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(st)}>
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Colours">
          {[3, 2].map((c) => <button key={c} type="button" role="radio" aria-checked={c === k} onClick={() => setK(c)}>{c} colours</button>)}
        </div>
      </div>
      <StepControls stepper={st} label="Cutset conditioning" />
      <p className={`now ${step.kind === 'solved' ? 'goal' : step.kind === 'empty' || step.kind === 'unsolvable' ? 'skip' : ''}`}>{message}</p>
      <div className="bt-body">
        <div className="bt-view au-pair">
          <AustraliaMap colours={assignment} focus={[SA]} />
          <ConstraintGraph colours={assignment} focus={step.kind === 'revise' ? [step.parent] : step.kind === 'assign' ? [step.v] : []}
            arc={step.kind === 'revise' ? [step.parent, step.child] : undefined}
            edge={(a, b) => (a === SA || b === SA ? 'cut' : TREE_EDGES.has(`${a}-${b}`) ? 'tree' : 'ok')}
            caption={(i) => (i === SA ? 'cutset' : undefined)} />
        </div>
        <table className="frontier domains-table">
          <thead><tr><th>variable</th><th>domain</th></tr></thead>
          <tbody>
            {[SA, ...ORDER].map((v) => (
              <tr key={v} className={(step.kind === 'revise' && step.parent === v) || (step.kind === 'assign' && step.v === v) ? 'current' : ''}>
                <td>{name(v)}{v === SA ? ' (cutset)' : PARENT_OF[v] === null ? ' (root)' : ` (parent ${name(PARENT_OF[v]!)})`}{assignment[v] !== undefined && <> = <b>{col(assignment[v]!)}</b></>}</td>
                <td>{'domains' in step && <DomainChips all={csp.domains[v]} kept={step.domains[v]} names={col} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
