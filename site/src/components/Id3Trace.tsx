import { useMemo, useState } from 'react';
import { id3, type Measure, type Row } from '../lib/dtree';
import { WEATHER, WEATHER_ATTRIBUTES } from '../data/weather';
import { StepControls, stepperKeys } from './StepControls';
import { TreeDiagram } from './TreeDiagram';
import { useStepper } from './useStepper';

/* ID3 on the fourteen days, one node at a time (build_tree in the notebook): the rows that reach the
   node, the gain of every remaining attribute, the winner, and the three base cases. A switch adds a
   unique day ID as an attribute, to show why plain information gain cannot be trusted with it. */

export default function Id3Trace() {
  const [withDay, setWithDay] = useState(false);
  const [measure, setMeasure] = useState<Measure>('gain');
  const data = useMemo<Row[]>(() => (withDay ? WEATHER.map((r, i) => ({ ...r, day: `D${i + 1}` })) : WEATHER), [withDay]);
  const attrs = withDay ? [...WEATHER_ATTRIBUTES, 'day'] : WEATHER_ATTRIBUTES;
  const steps = useMemo(() => id3(data, attrs, 'play', measure).steps, [data, measure]);
  const s = useStepper(steps, 1500);
  const step = s.step;
  const here = new Set(step.rows);
  const columns = [...(withDay ? ['day'] : []), ...WEATHER_ATTRIBUTES, 'play'];
  const maxScore = Math.max(0.01, ...(step.splits ?? []).map((x) => x[measure]));

  return (
    <div className="playground" tabIndex={-1} onKeyDown={stepperKeys(s)}>
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Split measure">
          <button type="button" role="radio" aria-checked={measure === 'gain'} onClick={() => setMeasure('gain')}>information gain</button>
          <button type="button" role="radio" aria-checked={measure === 'gainRatio'} onClick={() => setMeasure('gainRatio')}>gain ratio</button>
        </div>
        <label className="param"><input type="checkbox" checked={withDay} onChange={(e) => setWithDay(e.target.checked)} /> add a day ID (D1…D14) as an attribute</label>
      </div>
      <StepControls stepper={s} label="ID3" />
      <p className={`now ${step.kind === 'ok' ? 'goal' : step.kind === 'keep' ? 'skip' : ''}`}>{step.message}</p>
      <div className="id3-body">
        <div className="id3-data">
          <table className="frontier weather-table">
            <thead><tr>{columns.map((c) => <th key={c} className={c === step.chosen ? 'chosen' : ''}>{c}</th>)}</tr></thead>
            <tbody>
              {data.map((r, i) => (
                <tr key={i} className={here.has(i) ? `in ${r.play}` : 'out'}>
                  {columns.map((c) => <td key={c} className={c === step.chosen ? 'chosen' : ''}>{r[c]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small-text">{step.rows.length} of {data.length} rows reach this node</p>
        </div>
        <div className="id3-side">
          {step.splits ? (
            <div className="panel">
              <h4>{measure === 'gain' ? 'Information gain' : 'Gain ratio'} of each attribute here</h4>
              <ul className="gain-bars">
                {step.splits.map((sp) => (
                  <li key={sp.attribute} className={sp.attribute === step.chosen ? 'best' : ''}>
                    <span className="gb-name">{sp.attribute}</span>
                    <span className="gb-bar"><span style={{ width: `${(sp[measure] / maxScore) * 100}%` }} /></span>
                    <span className="gb-value">{sp[measure].toFixed(4)}</span>
                  </li>
                ))}
              </ul>
              {step.chosen && (
                <p className="muted small-text">
                  {step.chosen} splits these rows into{' '}
                  {step.splits.find((x) => x.attribute === step.chosen)!.branches.map((b) => `${b.value} (${b.labels.yes ?? 0} yes / ${b.labels.no ?? 0} no)`).join(', ')}.
                </p>
              )}
            </div>
          ) : (
            step.leaf && <p className={`verdict ${step.leaf === 'yes' ? 'good' : 'bad'}`}>leaf: <b>{step.leaf}</b></p>
          )}
          <TreeDiagram tree={step.tree} path={step.path} current={step.path} label="The tree as built so far" />
        </div>
      </div>
    </div>
  );
}
