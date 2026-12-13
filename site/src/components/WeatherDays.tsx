import { useState } from 'react';
import { WEATHER, WEATHER_ATTRIBUTES, WEATHER_VALUES } from '../data/weather';

/* The fourteen days, before any tree: the table, and the same table grouped by one attribute with
   the yes / no count of every group. Grouping by outlook already shows a pure group. */

export default function WeatherDays() {
  const [by, setBy] = useState<string | null>(null);
  const order = WEATHER.map((r, i) => ({ r, i }));
  if (by) order.sort((a, b) => WEATHER_VALUES[by].indexOf(a.r[by]) - WEATHER_VALUES[by].indexOf(b.r[by]) || a.i - b.i);
  const groups = by ? WEATHER_VALUES[by].map((v) => {
    const rows = WEATHER.filter((r) => r[by] === v);
    return { v, yes: rows.filter((r) => r.play === 'yes').length, no: rows.filter((r) => r.play === 'no').length };
  }) : [];
  const yes = WEATHER.filter((r) => r.play === 'yes').length;

  return (
    <div className="playground">
      <div className="pg-options">
        <span className="muted small-text">group by</span>
        <div className="segmented" role="radiogroup" aria-label="Group the days by">
          {[null, ...WEATHER_ATTRIBUTES].map((a) => (
            <button key={a ?? 'none'} type="button" role="radio" aria-checked={by === a} onClick={() => setBy(a)}>{a ?? 'nothing'}</button>
          ))}
        </div>
      </div>
      <div className="wd-body">
        <table className="frontier wd-table">
          <thead>
            <tr><th>day</th>{WEATHER_ATTRIBUTES.map((a) => <th key={a} className={a === by ? 'chosen' : ''}>{a}</th>)}<th>play</th></tr>
          </thead>
          <tbody>
            {order.map(({ r, i }, k) => (
              <tr key={i} className={by && k > 0 && order[k - 1].r[by] !== r[by] ? 'wd-break' : ''}>
                <td className="muted">D{i + 1}</td>
                {WEATHER_ATTRIBUTES.map((a) => <td key={a} className={a === by ? 'chosen' : ''}>{r[a]}</td>)}
                <td className={`wd-cls ${r.play}`}>{r.play}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="wd-groups">
          {by ? groups.map((g) => (
            <div key={g.v} className="wd-group">
              <span className="wd-label">{by} = <b>{g.v}</b></span>
              <span className="wd-bar" aria-hidden="true">
                <span className="yes" style={{ flexGrow: g.yes }} />
                <span className="no" style={{ flexGrow: g.no }} />
              </span>
              <span className="wd-count">{g.yes} yes · {g.no} no{g.yes === 0 || g.no === 0 ? ' · pure' : ''}</span>
            </div>
          )) : (
            <div className="wd-group">
              <span className="wd-label">all fourteen days</span>
              <span className="wd-bar" aria-hidden="true">
                <span className="yes" style={{ flexGrow: yes }} />
                <span className="no" style={{ flexGrow: WEATHER.length - yes }} />
              </span>
              <span className="wd-count">{yes} yes · {WEATHER.length - yes} no</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
