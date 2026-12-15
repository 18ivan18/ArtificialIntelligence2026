import { useState } from 'react';
import { SMALL_TREE, leafCount, luckPrune, luckTest } from '../lib/pruneTree';
import { SmallTree } from './SmallTree';

/* χ² pruning on the small tree: what each branch would hold if the attribute did not matter, beside
   what it does hold; then, out of 100 pure-luck splits, how many look at least this uneven. */

const { steps: STEPS, tree: PRUNED } = luckPrune(SMALL_TREE);
const LIMIT = 5;
const short = (v: number) => String(Math.round(v * 10) / 10);

function Bar({ yes, no }: { yes: number; no: number }) {
  return (
    <span className="lt-bar">
      <span className="yes" style={{ flexGrow: yes }}>{short(yes)}</span>
      <span className="no" style={{ flexGrow: no }}>{short(no)}</span>
    </span>
  );
}

export default function LuckTest() {
  const [k, setK] = useState(0);
  const [guess, setGuess] = useState<'keep' | 'cut' | null>(null);
  const [times, setTimes] = useState(1);
  const go = (to: number) => { setK(to); setGuess(null); setTimes(1); };

  if (k === STEPS.length) {
    return (
      <div className="playground">
        <p className="re-step">Finished</p>
        <p className="re-question">{leafCount(SMALL_TREE)} leaves became {leafCount(PRUNED)}: the same cut as reduced-error pruning, without keeping any days aside.</p>
        <SmallTree tree={PRUNED} label="The tree after χ² pruning" />
        <p className="muted small-text">outlook is never judged: its branches still hold splits that proved themselves.</p>
        <button type="button" className="btn" onClick={() => go(0)}>Start again</button>
      </div>
    );
  }

  const s = STEPS[k];
  const test = luckTest(s.node, times);
  const cut = test.delta < 3.841, verdict = cut ? 'cut' : 'keep';
  const first = s.cut ? 'cut' : 'keep';
  const inHundred = test.luck * 100;
  const often = inHundred < 0.1 ? 'fewer than 0.1' : `about ${short(inHundred)}`;
  const filled = Math.round(inHundred);

  return (
    <div className="playground">
      <p className="re-step">Split {k + 1} of {STEPS.length}, working up from the bottom</p>
      <p className="re-question">Does <b>{s.node.test}</b> really matter, or is this split just luck?</p>
      <div className="pw">
      <div><SmallTree tree={s.before} judged={s.node.id} label={`The tree, with the ${s.node.test} split being judged`} /></div>
      <div>
      <div className="lt-branches">
        {test.branches.map((b) => (
          <div key={b.value} className="lt-branch">
            <p><b>{s.node.test} = {b.value}</b> <span className="muted">· {b.yes + b.no} training days</span></p>
            <div className="lt-row"><span>if it didn’t matter</span><Bar yes={b.expectedYes} no={b.expectedNo} /></div>
            <div className="lt-row"><span>what we got</span><Bar yes={b.yes} no={b.no} /></div>
          </div>
        ))}
      </div>
      <p className="muted small-text re-key">
        <span className="lt-chip yes" /> yes <span className="lt-chip no" /> no. If {s.node.test} didn’t matter, every branch would have the same mix as the box above it: {s.node.yes} yes to {s.node.no} no.
      </p>
      {guess === null ? (
        <div className="re-options">
          <button type="button" className="re-option" onClick={() => setGuess('keep')}><b>It matters</b><span>the bars differ too much for luck: keep the split</span></button>
          <button type="button" className="re-option" onClick={() => setGuess('cut')}><b>Just luck</b><span>luck could easily do this: cut it</span></button>
        </div>
      ) : (
        <div className="lt-verdict" aria-live="polite">
          <div className="lt-hundred" role="img" aria-label={`${often} of 100 pure-luck splits are at least this uneven; the limit is ${LIMIT}`}>
            {Array.from({ length: 100 }, (_, i) => <span key={i} className={`${i < filled ? 'hit' : ''}${i < LIMIT ? ' limit' : ''}`} />)}
          </div>
          <div>
            <p>
              {times === 1 && <b>{guess === first ? 'Yes' : 'Not quite'}: {verdict}. </b>}
              {times > 1 && <b>Now {verdict}. </b>}
              Out of 100 splits made by pure luck, <b>{often}</b> would be at least this uneven.{' '}
              {cut ? `That is more than our limit of ${LIMIT}, so this split proves nothing.` : `That is within our limit of ${LIMIT}, so we believe the split.`}
            </p>
            <p className="muted small-text">Δ = {test.delta.toFixed(2)}, {cut ? 'below' : 'above'} the critical value 3.84.{times > 1 && ' Same proportions as before: more days make the same difference harder to blame on luck.'}</p>
            <div className="lt-buttons">
              <button type="button" className="btn primary" onClick={() => go(k + 1)}>{k + 1 < STEPS.length ? 'Next split' : 'See the result'}</button>
              {s.cut && <button type="button" className="btn" onClick={() => setTimes(times === 1 ? 10 : 1)}>{times === 1 ? 'What if we had 10× the days?' : 'Back to the real data'}</button>}
            </div>
          </div>
        </div>
      )}
      </div>
      </div>
    </div>
  );
}
