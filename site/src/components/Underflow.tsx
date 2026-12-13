import { useState } from 'react';

/* Multiply n word probabilities in double precision, the way the formula says, and watch the product
   reach zero; add their logarithms instead and nothing happens. The product is computed for real
   here, one multiplication at a time, in the same 64-bit floats NumPy uses. */

const PS = [1e-2, 1e-3, 1e-4];
const MAX_N = 400;
const W = 520, H = 190, PAD = { l: 58, r: 12, t: 12, b: 30 };
const r2 = (v: number) => Math.round(v * 100) / 100;
const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const pow10 = (e: number) => `10${String(e).replace(/./g, (ch) => SUP[ch] ?? ch)}`;

function product(p: number, n: number) {
  let v = 1;
  for (let i = 0; i < n; i++) v *= p;
  return v;
}

export default function Underflow() {
  const [n, setN] = useState(19);
  const [pi, setPi] = useState(1);
  const p = PS[pi];
  const exact = n * Math.log10(p);
  const floating = product(p, n);
  const zeroAt = Array.from({ length: MAX_N }, (_, i) => i + 1).find((k) => product(p, k) === 0);
  const subAt = Array.from({ length: MAX_N }, (_, i) => i + 1).find((k) => product(p, k) < 2.2250738585072014e-308);

  const ymin = -MAX_N * 4;
  const x = (k: number) => r2(PAD.l + (k / MAX_N) * (W - PAD.l - PAD.r));
  const y = (v: number) => r2(PAD.t + (v / ymin) * (H - PAD.t - PAD.b));
  const computed = Array.from({ length: MAX_N + 1 }, (_, k) => {
    const v = product(p, k);
    return `${x(k)},${y(v === 0 ? ymin : Math.log10(v))}`;
  }).join(' ');

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">words n = <b>{n}</b>
          <input type="range" min={1} max={MAX_N} value={n} onChange={(e) => setN(Number(e.target.value))} />
        </label>
        <div className="segmented" role="radiogroup" aria-label="Probability of each word">
          {PS.map((v, i) => <button key={v} type="button" role="radio" aria-checked={pi === i} onClick={() => setPi(i)}>Pr[word | c] = {v}</button>)}
        </div>
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="log10 of the product against the number of words">
        {[0, -400, -800, -1200, -1600].map((v) => <g key={v} className="grid"><line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} /><text x={PAD.l - 5} y={y(v)}>{pow10(v)}</text></g>)}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(-308)} y2={y(-308)} className="nb-floor" />
        <text x={W - PAD.r} y={y(-308) - 4} className="axis-label end">smallest normal double, {pow10(-308)}</text>
        <polyline points={`${x(0)},${y(0)} ${x(MAX_N)},${y(MAX_N * Math.log10(p))}`} className="acc-line train" />
        <polyline points={computed} className="acc-line test" />
        <line x1={x(n)} x2={x(n)} y1={PAD.t} y2={H - PAD.b} className="ec-cursor" />
        {[0, 100, 200, 300, 400].map((k) => <text key={k} x={x(k)} y={H - 14} textAnchor="middle" className="axis-label">{k}</text>)}
        <text x={(W + PAD.l) / 2} y={H - 2} textAnchor="middle" className="axis-label">words in the document</text>
      </svg>
      <ul className="legend">
        <li><span className="swatch line lin-l" />the true value, from the sum of logs</li>
        <li><span className="swatch line knn-l" />the product, multiplied out in 64-bit floats</li>
      </ul>
      <p className="stats">
        <span>product <b>{floating === 0 ? '0' : floating.toExponential(3)}</b></span>
        <span>sum of logs <b>{(n * Math.log(p)).toFixed(2)}</b> (= {pow10(Math.round(exact))})</span>
        <span>{floating === 0 ? <b className="bad-text">underflowed: every class now scores exactly 0</b> : subAt && n >= subAt ? 'losing digits (subnormal)' : 'still representable'}</span>
      </p>
      <p className="muted small-text">
        At {p} per word the product starts losing digits after {subAt} words and is exactly zero after {zeroAt}. That is not an extreme setting:
        under the notebook's model the average counted word in a test tweet has probability about 10⁻³ under its own class, and the median tweet
        has 9 counted words, so a dozen tweets' worth of text is already zero. A page of text is out of range for any vocabulary. The sum of
        the logs has no such problem: a few thousand numbers around −7 are nothing to a double.
      </p>
    </div>
  );
}
