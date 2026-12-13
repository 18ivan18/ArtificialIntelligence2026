import { useMemo, useState } from 'react';
import { classify, id3, type Row } from '../lib/dtree';
import { WEATHER, WEATHER_ATTRIBUTES, WEATHER_VALUES } from '../data/weather';
import { TreeDiagram } from './TreeDiagram';

/* Prediction is a walk from the root: one test per level, so it costs the depth, not the size.
   Pick a day; the path through the notebook's tree lights up. */

export default function ClassifyDay() {
  const tree = useMemo(() => id3(WEATHER, WEATHER_ATTRIBUTES, 'play').tree, []);
  const [day, setDay] = useState<Row>({ outlook: 'sunny', temperature: 'cool', humidity: 'high', wind: 'weak' });
  const { label, path } = classify(tree, day);
  const used = new Set(path.map(([a]) => a));

  return (
    <div className="playground">
      <div className="day-picker">
        {WEATHER_ATTRIBUTES.map((a) => (
          <div key={a} className={`day-attr${used.has(a) ? ' used' : ''}`}>
            <span className="day-name">{a}</span>
            <div className="segmented" role="radiogroup" aria-label={a}>
              {WEATHER_VALUES[a].map((v) => (
                <button key={v} type="button" role="radio" aria-checked={day[a] === v} onClick={() => setDay({ ...day, [a]: v })}>{v}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <TreeDiagram tree={tree} path={path} current={path} label="The decision tree learned from the fourteen days" />
      <p className={`verdict ${label === 'yes' ? 'good' : 'bad'}`}>
        {path.map(([a, v]) => `${a} = ${v}`).join(' → ')} → <b>play: {label}</b>. {path.length} {path.length === 1 ? 'test' : 'tests'}
        {used.size < WEATHER_ATTRIBUTES.length && <> · {WEATHER_ATTRIBUTES.filter((a) => !used.has(a)).join(' and ')} never looked at</>}
      </p>
    </div>
  );
}
