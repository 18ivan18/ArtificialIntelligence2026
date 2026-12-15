import { useState } from 'react';
import { DAY_ATTRIBUTES, NEW_DAYS, SIXTY_DAYS } from '../data/sixtyDays';
import { SMALL_TREE, kidsOf, type CountNode, type Day } from '../lib/pruneTree';
import { SmallTree } from './SmallTree';

/* The data behind the pruning tree: click a box to list the days that reach it. Equal days share a
   row, so the two columns on the right add up to the counts in the box. */

function pathTo(n: CountNode, id: string, path: [string, string][] = []): [string, string][] | null {
  if (n.id === id) return path;
  for (const [value, k] of kidsOf(n)) {
    const found = pathTo(k, id, [...path, [n.test!, value]]);
    if (found) return found;
  }
  return null;
}

export default function PruneDays() {
  const [id, setId] = useState(SMALL_TREE.id);
  const [fresh, setFresh] = useState(false);
  const all = fresh ? NEW_DAYS : SIXTY_DAYS;
  const path = pathTo(SMALL_TREE, id)!;
  const here = all.filter((d) => path.every(([a, v]) => d[a] === v));
  const kinds = new Map<string, { day: Day; yes: number; no: number }>();
  for (const d of here) {
    const key = DAY_ATTRIBUTES.map((a) => d[a]).join();
    const kind = kinds.get(key) ?? { day: d, yes: 0, no: 0 };
    kind[d.play]++;
    kinds.set(key, kind);
  }
  const yes = here.filter((d) => d.play === 'yes').length;
  const fixed = new Set(path.map(([a]) => a));
  return (
    <div className="playground">
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Which days">
          <button type="button" role="radio" aria-checked={!fresh} onClick={() => setFresh(false)}>{SIXTY_DAYS.length} training days</button>
          <button type="button" role="radio" aria-checked={fresh} onClick={() => setFresh(true)}>{NEW_DAYS.length} new days</button>
        </div>
        <span className="muted small-text">Click a box in the tree to see its days.</span>
      </div>
      <div className="pw">
        <div><SmallTree tree={SMALL_TREE} picked={id} onPick={setId} label="The tree grown on the sixty days; choose a box to list its days" /></div>
        <div>
          <p className="pd-here" aria-live="polite">
            {path.length ? path.map(([a, v]) => `${a} = ${v}`).join(', ') : fresh ? 'All the new days' : 'All the training days'}: <b>{here.length} days</b>, {yes} yes and {here.length - yes} no
          </p>
          <div className="pd-scroll" tabIndex={0} role="region" aria-label="The days that reach this box">
            <table className="frontier pd-table">
              <thead><tr>{DAY_ATTRIBUTES.map((a) => <th key={a}>{a}</th>)}<th>yes</th><th>no</th></tr></thead>
              <tbody>
                {[...kinds.entries()].map(([key, k]) => (
                  <tr key={key}>
                    {DAY_ATTRIBUTES.map((a) => <td key={a} className={fixed.has(a) ? 'fixed' : ''}>{k.day[a]}</td>)}
                    <td className="wd-cls yes">{k.yes || ''}</td><td className="wd-cls no">{k.no || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
