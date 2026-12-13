import { useMemo, useState } from 'react';
import { thresholds } from '../lib/dtree';
import { WEATHER, WEATHER_NUMERIC } from '../data/weather';

/* A continuous attribute is split with a test value ≤ t. Sort the examples and try every midpoint:
   the gain of each is drawn, and the best one always sits where the label changes. */

const W = 640, PAD = 34;

export default function ThresholdSweep() {
  const [attr, setAttr] = useState<'humidity' | 'temperature'>('humidity');
  const values = WEATHER_NUMERIC[attr];
  const labels = WEATHER.map((r) => r.play);
  const ts = useMemo(() => thresholds(values, labels), [attr]);
  const bestIdx = ts.reduce((b, t, i) => (t.gain > ts[b].gain ? i : b), 0);
  const [pick, setPick] = useState<number | null>(null);
  const k = pick !== null && pick < ts.length ? pick : bestIdx;
  const t = ts[k];
  const lo = Math.min(...values) - 2, hi = Math.max(...values) + 2;
  const x = (v: number) => PAD + ((v - lo) / (hi - lo)) * (W - 2 * PAD);
  const maxGain = Math.max(...ts.map((g) => g.gain));
  // Stack points with equal values so all fourteen show.
  const stack = new Map<number, number>();
  const dots = values.map((v, i) => {
    const level = stack.get(v) ?? 0;
    stack.set(v, level + 1);
    return { v, label: labels[i], level };
  });
  const left = dots.filter((d) => d.v <= t.t), right = dots.filter((d) => d.v > t.t);
  const tally = (ds: typeof dots) => `${ds.filter((d) => d.label === 'yes').length} yes / ${ds.filter((d) => d.label === 'no').length} no`;

  return (
    <div className="playground">
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Attribute">
          {(['humidity', 'temperature'] as const).map((a) => (
            <button key={a} type="button" role="radio" aria-checked={a === attr} onClick={() => { setAttr(a); setPick(null); }}>{a}</button>
          ))}
        </div>
        <label className="param">
          t = <b>{t.t}</b>
          <input type="range" min={0} max={ts.length - 1} value={k} onChange={(e) => setPick(Number(e.target.value))} />
        </label>
        <button type="button" className="btn" onClick={() => setPick(bestIdx)}>best</button>
      </div>
      <svg className="sweep" viewBox={`0 0 ${W} 200`} role="img" aria-label={`${attr} values of the fourteen days and the gain of every threshold`}>
        {ts.map((g, i) => {
          // Rounded, so the server render and the browser agree (log2 may differ in the last bits).
          const h = Math.round((g.gain / maxGain) * 7000) / 100;
          return (
            <g key={g.t} className={`sw-bar${i === k ? ' on' : ''}${g.boundary ? '' : ' inner'}`} onClick={() => setPick(i)}>
              <rect x={x(g.t) - 5} y={90 - h} width={10} height={Math.max(h, 1)} rx={2} />
              {i === k && <text x={x(g.t)} y={84 - h}>{g.gain.toFixed(3)}</text>}
            </g>
          );
        })}
        <line x1={PAD} x2={W - PAD} y1={92} y2={92} className="sw-axis" />
        <line x1={x(t.t)} x2={x(t.t)} y1={20} y2={190} className="sw-cut" />
        {dots.map((d, i) => <circle key={i} cx={x(d.v)} cy={120 + d.level * 14} r={6} className={`sw-dot ${d.label}`} />)}
        {[...new Set(values)].sort((a, b) => a - b).map((v) => <text key={v} x={x(v)} y={196} className="sw-tick">{v}</text>)}
      </svg>
      <p className="stats">
        <span>{attr} ≤ {t.t}: <b>{tally(left)}</b></span>
        <span>{attr} &gt; {t.t}: <b>{tally(right)}</b></span>
        <span>gain <b>{t.gain.toFixed(4)}</b>{k === bestIdx ? ' (the best)' : ''}</span>
        {!t.boundary && <span>both neighbours have the same label: moving t here cannot beat the boundary next to it</span>}
      </p>
    </div>
  );
}
