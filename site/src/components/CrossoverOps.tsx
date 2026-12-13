import { useState, type ReactElement } from 'react';
import { PyRandom } from '../lib/pyrandom';

type Op = 'one' | 'two' | 'uniform' | 'wrong' | 'arithmetic';

const MOTHER = 'the univarsitx', FATHER = 'tge unxversity';
const OPS: Record<Op, string> = { one: 'one-point', two: 'two-point', uniform: 'uniform', wrong: 'one-point, written wrong', arithmetic: 'arithmetic' };
const L = MOTHER.length;

interface Gene { c: string; from: 'm' | 'f'; at: number }

function children(op: Op, i: number, j: number, mask: boolean[]): [Gene[], Gene[]] {
  const g = (from: 'm' | 'f', at: number): Gene => ({ c: (from === 'm' ? MOTHER : FATHER)[at], from, at });
  const pick = (first: 'm' | 'f', inside: (p: number) => boolean): Gene[] =>
    Array.from({ length: L }, (_, p) => g(inside(p) ? (first === 'm' ? 'f' : 'm') : first, p));
  if (op === 'one') return [pick('m', (p) => p >= i), pick('f', (p) => p >= i)];
  if (op === 'two') return [pick('m', (p) => p >= i && p < j), pick('f', (p) => p >= i && p < j)];
  if (op === 'uniform') return [pick('m', (p) => !mask[p]), pick('f', (p) => !mask[p])];
  const head = (from: 'm' | 'f', other: 'm' | 'f'): Gene[] => [
    ...Array.from({ length: L - i }, (_, q) => g(from, i + q)),
    ...Array.from({ length: i }, (_, q) => g(other, q)),
  ];
  return [pick('m', (p) => p >= i), head('m', 'f')];
}

function Row({ genes, label, i, j, op }: { genes: Gene[]; label: string; i: number; j: number; op: Op }): ReactElement {
  return (
    <div className="xo-row">
      <span className="xo-label">{label}</span>
      <span className="genes">
        {genes.map((g, p) => {
          const cut = (op === 'one' || op === 'wrong') ? p === i : op === 'two' ? p === i || p === j : false;
          const moved = g.at !== p;
          return <span key={p} className={`gene ${g.from}${cut ? ' cut' : ''}${moved ? ' moved' : ''}`} title={moved ? `came from position ${g.at}` : undefined}>{g.c === ' ' ? '␣' : g.c}</span>;
        })}
      </span>
    </div>
  );
}

function Arithmetic(): ReactElement {
  const [alpha, setAlpha] = useState(0.3);
  const m = [1.5, 4.2], f = [5.5, 1.4];
  const blend = (a: number): number[] => m.map((v, d) => a * v + (1 - a) * f[d]);
  const c1 = blend(alpha), c2 = blend(1 - alpha);
  const S = 40, size = 7 * S;
  const X = (v: number): number => Math.round(v * S * 100) / 100, Y = (v: number): number => Math.round((size - v * S) * 100) / 100;
  const fmt = (v: number[]): string => `(${v.map((x) => x.toFixed(2)).join(', ')})`;
  return (
    <div className="xo-arith">
      <svg className="plane" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Two real-valued parents and the children arithmetic crossover makes">
        {Array.from({ length: 7 }, (_, t) => <line key={t} className="kd-box" x1={X(t)} x2={X(t)} y1={0} y2={size} />)}
        {Array.from({ length: 7 }, (_, t) => <line key={`h${t}`} className="kd-box" x1={0} x2={size} y1={Y(t)} y2={Y(t)} />)}
        <line className="xo-segment" x1={X(m[0])} y1={Y(m[1])} x2={X(f[0])} y2={Y(f[1])} />
        <circle className="xo-parent m" cx={X(m[0])} cy={Y(m[1])} r={8} />
        <circle className="xo-parent f" cx={X(f[0])} cy={Y(f[1])} r={8} />
        <circle className="xo-child" cx={X(c1[0])} cy={Y(c1[1])} r={6} />
        <circle className="xo-child two" cx={X(c2[0])} cy={Y(c2[1])} r={6} />
        <text className="kd-label" x={X(m[0]) + 12} y={Y(m[1]) - 8}>mother</text>
        <text className="kd-label" x={X(f[0]) - 12} y={Y(f[1]) + 22} textAnchor="end">father</text>
      </svg>
      <div>
        <label className="param">α = <b>{alpha.toFixed(2)}</b>
          <input type="range" min={0} max={1} step={0.05} value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} />
        </label>
        <p className="small-text">child 1 = α · mother + (1 − α) · father = <b>{fmt(c1)}</b></p>
        <p className="small-text">child 2 = (1 − α) · mother + α · father = <b>{fmt(c2)}</b></p>
        <p className="muted small-text" style={{ marginTop: '0.5rem' }}>
          {Math.abs(alpha - 0.5) < 1e-9 ? 'At α = 0.5 both children are the midpoint: two identical offspring, half the brood wasted.'
            : alpha === 0 || alpha === 1 ? 'At α = 0 or 1 the children are copies of the parents.'
            : 'Every child lies on the segment between its parents. Nothing outside it, the box the population already spans, can ever be produced by crossover alone.'}
        </p>
      </div>
    </div>
  );
}

export default function CrossoverOps(): ReactElement {
  const [op, setOp] = useState<Op>('one');
  const [i, setI] = useState(4);
  const [j, setJ] = useState(9);
  const [seed, setSeed] = useState(2);
  const [mask, setMask] = useState<boolean[]>(() => { const r = new PyRandom(1); return Array.from({ length: L }, () => r.random() < 0.5); });
  const [a, b] = children(op, i, Math.max(i, j), mask);
  const target = 'the university';
  const score = (gs: Gene[]): number => gs.filter((g, p) => g.c === target[p]).length;
  const inPlace = b.filter((g, p) => g.at === p).length;

  return (
    <div className="playground">
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Crossover">
          {(Object.keys(OPS) as Op[]).map((o) => <button key={o} type="button" role="radio" aria-checked={o === op} onClick={() => setOp(o)}>{OPS[o]}</button>)}
        </div>
      </div>
      {op === 'arithmetic' ? <Arithmetic /> : (
        <>
          <div className="pg-options" style={{ marginTop: '0.7rem' }}>
            {op !== 'uniform' && (
              <label className="param">{op === 'two' ? 'first point' : 'point'} <b>{i}</b>
                <input type="range" min={1} max={L - 1} value={i} onChange={(e) => setI(Number(e.target.value))} />
              </label>
            )}
            {op === 'two' && (
              <label className="param">second point <b>{Math.max(i, j)}</b>
                <input type="range" min={1} max={L - 1} value={Math.max(i, j)} onChange={(e) => setJ(Number(e.target.value))} />
              </label>
            )}
            {op === 'uniform' && (
              <button type="button" className="btn" onClick={() => { const r = new PyRandom(seed); setSeed(seed + 1); setMask(Array.from({ length: L }, () => r.random() < 0.5)); }}>new random mask</button>
            )}
          </div>
          <div className="xo-rows">
            <Row genes={[...MOTHER].map((c, p) => ({ c, from: 'm', at: p }))} label="mother" i={i} j={j} op={op} />
            <Row genes={[...FATHER].map((c, p) => ({ c, from: 'f', at: p }))} label="father" i={i} j={j} op={op} />
            {op === 'uniform' && (
              <div className="xo-row">
                <span className="xo-label">mask</span>
                <span className="genes">{mask.map((v, p) => (
                  <button key={p} type="button" className="gene mask" aria-pressed={v} onClick={() => setMask(mask.map((x, q) => (q === p ? !x : x)))}>{v ? 1 : 0}</button>
                ))}</span>
              </div>
            )}
            <Row genes={a} label="child 1" i={i} j={j} op={op} />
            <Row genes={b} label="child 2" i={i} j={j} op={op} />
          </div>
          <p className="stats">
            <span>target <code>{target}</code></span>
            <span>mother <b>{score([...MOTHER].map((c, p) => ({ c, from: 'm', at: p })))}</b></span>
            <span>father <b>{score([...FATHER].map((c, p) => ({ c, from: 'f', at: p })))}</b></span>
            <span>child 1 <b>{score(a)}</b></span>
            <span>child 2 <b>{score(b)}</b></span>
          </p>
          <p className="muted small-text">
            {op === 'one' && 'The mother is right in the first half and the father in the second. A point between their mistakes, at 7, 8 or 9, gives a perfect child, and its sibling gets all four mistakes.'}
            {op === 'two' && 'The middle is swapped and both ends stay. With one-point, the first and last genes of a parent can never end up in the same child; two-point lets them.'}
            {op === 'uniform' && 'Each gene is decided on its own: click the mask to flip one. Child 2 is always child 1\'s mirror image.'}
            {op === 'wrong' && `Child 2 here is mother[i:] + father[:i]: the right length and the right letters, but only ${inPlace} of ${L} genes are still where they were. A gene means "the letter at position p", so moving it throws away what the parent had learned.`}
          </p>
        </>
      )}
      <ul className="legend">
        <li><span className="gene m">a</span> from the mother</li>
        <li><span className="gene f">a</span> from the father</li>
        {op === 'wrong' && <li><span className="gene f moved">a</span> moved from its position</li>}
      </ul>
    </div>
  );
}
