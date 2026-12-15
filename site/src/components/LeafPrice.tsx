import { useState } from 'react';
import { NEW_DAYS } from '../data/sixtyDays';
import { SMALL_TREE, cheapest, priceSequence, rightOn } from '../lib/pruneTree';
import { SmallTree } from './SmallTree';

/* Cost-complexity pruning on the small tree: every candidate tree has a bill, its mistakes plus a
   price for each leaf. Raise the price and the cheapest tree gets smaller, one branch at a time. */

const TREES = priceSequence(SMALL_TREE);
const MAX = 5;
const WIDEST = Math.max(...TREES.map((t) => t.mistakes + MAX * t.leaves));
const RIGHT = TREES.map((t) => rightOn(t.tree, NEW_DAYS));
const MOST = Math.max(...RIGHT);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function LeafPrice() {
  const [price, setPrice] = useState(0);
  const [checked, setChecked] = useState(false);
  const now = cheapest(TREES, price);
  const t = TREES[now];
  return (
    <div className="playground">
      <label className="lp-price">
        <span>Price of one leaf: <b>{plural(price, 'mistake', 'mistakes')}</b></span>
        <input type="range" min={0} max={MAX} step={0.5} value={price} onChange={(e) => setPrice(Number(e.target.value))} />
      </label>
      <p className="re-question">
        {now === 0 ? 'Leaves are cheap, so the full tree wins.'
          : t.leaves === 1 ? 'Leaves are so expensive that no split is worth it.'
          : <>The cheapest tree has lost <b>{TREES.slice(1, now + 1).map((x) => x.cut).join(' and ')}</b>.</>}
      </p>
      <div className="pw">
      <div><SmallTree tree={t.tree} label={`The cheapest tree, with ${plural(t.leaves, 'leaf', 'leaves')}`} /></div>
      <div>
      <table className="lp-bills">
        <thead><tr><th>tree</th><th>its bill: <span className="lt-chip no" /> mistakes + <span className="lt-chip leafy" /> leaves × price</th>{checked && <th>new days right</th>}</tr></thead>
        <tbody>
          {TREES.map((x, i) => {
            const bill = x.mistakes + price * x.leaves;
            return (
              <tr key={x.leaves} className={i === now ? 'on' : ''}>
                <td>{plural(x.leaves, 'leaf', 'leaves')}</td>
                <td>
                  <span className="lp-track">
                    <span className="lp-mistakes" style={{ width: `${(82 * x.mistakes) / WIDEST}%` }} />
                    <span className="lp-leaves" style={{ width: `${(82 * price * x.leaves) / WIDEST}%` }} />
                    <span className="lp-total">{bill}{i === now && <b className="lp-tag"> cheapest</b>}</span>
                  </span>
                </td>
                {checked && <td>{RIGHT[i]} of {NEW_DAYS.length}{RIGHT[i] === MOST && <b> best</b>}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="lt-buttons">
        <button type="button" className="btn" onClick={() => setChecked(!checked)}>{checked ? 'Hide the new days' : 'Which price is right? Ask the new days'}</button>
      </div>
      {checked && <p className="muted small-text">The {TREES[RIGHT.indexOf(MOST)].leaves}-leaf tree does best on days it has not seen, so any price from {TREES[RIGHT.indexOf(MOST)].from} up to just under {TREES[RIGHT.indexOf(MOST) + 1].from} is a good one.</p>}
      </div>
      </div>
    </div>
  );
}
