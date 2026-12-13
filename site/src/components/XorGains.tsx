import { split, type Row } from '../lib/dtree';

/* XOR with two copies of each row: neither attribute has any gain on its own, yet after splitting
   on one, the other separates the classes perfectly. Rendered at build time; no JavaScript. */

const XOR: Row[] = [];
for (const A of ['0', '1']) for (const B of ['0', '1']) for (let k = 0; k < 2; k++) XOR.push({ A, B, play: A !== B ? 'yes' : 'no' });

export function XorGains() {
  const root = (['A', 'B'] as const).map((a) => [a, split(XOR, a, 'play').gain] as const);
  const below = ['0', '1'].map((v) => [v, split(XOR.filter((r) => r.A === v), 'B', 'play').gain] as const);
  return (
    <div className="xor-gains">
      <table className="frontier">
        <thead><tr><th>A</th><th>B</th><th>class = A xor B</th></tr></thead>
        <tbody>
          {[['0', '0'], ['0', '1'], ['1', '0'], ['1', '1']].map(([a, b]) => <tr key={a + b}><td>{a}</td><td>{b}</td><td>{a !== b ? 'yes' : 'no'}</td></tr>)}
        </tbody>
      </table>
      <ul className="xor-facts">
        {root.map(([a, g]) => <li key={a}>gain of <b>{a}</b> at the root: <b>{g.toFixed(4)}</b> bits</li>)}
        {below.map(([v, g]) => <li key={v}>after <b>A = {v}</b>, gain of <b>B</b>: <b>{g.toFixed(4)}</b> bits</li>)}
      </ul>
    </div>
  );
}
