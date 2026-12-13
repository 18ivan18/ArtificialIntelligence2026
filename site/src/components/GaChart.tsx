import type { ReactElement } from 'react';

export interface Series { values: number[]; cls: string; label: string }

const W = 360, H = 150, PAD = { l: 30, r: 10, t: 10, b: 22 };
const r2 = (v: number): number => Math.round(v * 100) / 100;

export function GaChart({ series, upTo, max, total, target, label }: { series: Series[]; upTo: number; max: number; total: number; target?: number; label: string }): ReactElement {
  const x = (i: number): number => r2(PAD.l + (i / Math.max(1, total - 1)) * (W - PAD.l - PAD.r));
  const y = (v: number): number => r2(PAD.t + (H - PAD.t - PAD.b) * (1 - Math.max(0, v) / max));
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {[0, max].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 6} y={y(v)}>{Number.isInteger(v) ? v : v.toFixed(1)}</text></g>)}
        {target !== undefined && target !== max && <line className="sel-even" x1={PAD.l} x2={W - PAD.r} y1={y(target)} y2={y(target)} />}
        {series.map((s) => <polyline key={s.cls} className={`acc-line ${s.cls}`} points={s.values.slice(0, upTo + 1).map((v, i) => `${x(i)},${y(v)}`).join(' ')} />)}
        <line className="ec-cursor" x1={x(upTo)} x2={x(upTo)} y1={PAD.t} y2={H - PAD.b} />
        <text className="axis-label" x={PAD.l} y={H - 6}>generation 0</text>
        <text className="axis-label end" x={W - PAD.r} y={H - 6}>{total - 1}</text>
      </svg>
      <ul className="legend">{series.map((s) => <li key={s.cls}><span className={`swatch line ${s.cls}-l`} /> {s.label}</li>)}</ul>
    </>
  );
}
