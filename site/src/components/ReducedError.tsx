import { useState } from 'react';
import { NEW_DAYS } from '../data/sixtyDays';
import { SMALL_TREE, leafCount, majority, reducedError, rightOn } from '../lib/pruneTree';
import { SmallTree } from './SmallTree';

/* Reduced-error pruning on the small tree: new days fall into the leaves, the reader guesses whether
   the split survives, and only then are the two options scored. */

const STEPS = reducedError(SMALL_TREE, NEW_DAYS);
const days = (n: number) => `${n} new day${n === 1 ? '' : 's'}`;

export default function ReducedError() {
  const [k, setK] = useState(0);
  const [guess, setGuess] = useState<'keep' | 'cut' | null>(null);
  const go = (to: number) => { setK(to); setGuess(null); };

  if (k === STEPS.length) {
    const after = STEPS.at(-1)!.after;
    return (
      <div className="playground">
        <p className="re-step">Finished</p>
        <p className="re-question">{leafCount(SMALL_TREE)} leaves became {leafCount(after)}, and the smaller tree does better on the new days.</p>
        <SmallTree tree={after} days={NEW_DAYS} marked label="The pruned tree with the new days under its leaves" />
        <p className="stats">
          <span>before <b>{rightOn(SMALL_TREE, NEW_DAYS)} of {NEW_DAYS.length}</b> right</span>
          <span>after <b>{rightOn(after, NEW_DAYS)} of {NEW_DAYS.length}</b> right</span>
        </p>
        <button type="button" className="btn" onClick={() => go(0)}>Start again</button>
      </div>
    );
  }

  const s = STEPS[k];
  const leaf = majority(s.node), verdict = s.cut ? 'cut' : 'keep';
  const options = [
    { id: 'keep', title: 'Keep the split', text: 'each branch gives its own answer', right: s.splitRight },
    { id: 'cut', title: 'Cut it', text: `one leaf that always says ${leaf}`, right: s.leafRight },
  ] as const;

  return (
    <div className="playground">
      <p className="re-step">Split {k + 1} of {STEPS.length}, working up from the bottom</p>
      <p className="re-question">{days(s.days.length)} reach <b>{s.node.test}?</b> Keep the split, or cut it?</p>
      <div className="pw">
      <div><SmallTree tree={s.before} judged={s.node.id} days={NEW_DAYS} marked={guess !== null} label={`The tree, with the ${s.node.test} split being judged`} /></div>
      <div>
      <p className="muted small-text re-key">
        Counts in the boxes: training days. <span className="re-dot yes">Y</span> <span className="re-dot no">N</span> under the leaves: new days and what really happened.
      </p>
      <div className="re-options">
        {options.map((o) => (
          <button key={o.id} type="button" disabled={guess !== null} onClick={() => setGuess(o.id)}
            className={`re-option${guess && o.id === verdict ? ' winner' : ''}${guess === o.id ? ' picked' : ''}`}>
            <b>{o.title}</b>
            <span>{o.text}</span>
            <span className="re-score">{guess ? `${o.right} of ${s.days.length} right` : '?'}</span>
          </button>
        ))}
      </div>
      <div className="re-result" aria-live="polite">
        {guess && (
          <>
            <p>
              <b>{guess === verdict ? 'Yes' : 'Not quite'}: {verdict}.</b>{' '}
              {s.cut
                ? `The single leaf gets ${s.leafRight} right and the split only ${s.splitRight}. What it learned from ${s.node.yes + s.node.no} training days did not hold on new ones.`
                : `The split gets ${s.splitRight} right, a single leaf only ${s.leafRight}. It helps on days the tree has never seen.`}
            </p>
            <button type="button" className="btn primary" onClick={() => go(k + 1)}>{k + 1 < STEPS.length ? 'Next split' : 'See the result'}</button>
          </>
        )}
      </div>
      </div>
      </div>
    </div>
  );
}
