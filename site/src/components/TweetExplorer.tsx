import { useMemo, useState } from 'react';
import { argmax, posterior } from '../lib/nb';
import { CLASSES, STOP_WORDS, TERM_INDEX, TEST, TEST_TOKENS, TOTALS, scoreTweet, tokens, tweetModel } from '../data/tweetModel';

/* The notebook's model on the 2,928 test tweets, in the browser: the same vocabulary, the same
   counts, alpha = 1, the same 0.758. Type a tweet, or click a cell of the confusion matrix to pull
   out a tweet the model got right or wrong in that particular way. */

const WORD = /[\p{L}\p{N}_]{2,}/gu;
const START = 'I love flying with @VirginAmerica but my bag was lost and nobody answered for 2 hours';
const fmt = (v: number) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2);

export default function TweetExplorer() {
  const model = tweetModel(1);
  const [text, setText] = useState(START);
  const [picked, setPicked] = useState<number | null>(null);
  const [cell, setCell] = useState<[number, number] | null>(null);

  // predictions for the whole test set, once
  const predicted = useMemo(() => TEST_TOKENS().map((tk) => argmax(scoreTweet(model, tk))), [model]);
  const matrix = CLASSES.map((_, a) => CLASSES.map((_, p) => predicted.filter((q, i) => TEST[i][1] === a && q === p).length));
  const accuracy = predicted.filter((q, i) => q === TEST[i][1]).length / TEST.length;

  const toks = tokens(text);
  const scores = scoreTweet(model, toks);
  const post = posterior(scores);
  const winner = argmax(scores);
  const known = toks.filter((t) => t.index !== undefined);
  const truth = picked !== null && TEST[picked][0] === text ? TEST[picked][1] : null;

  const pick = (a: number, p: number) => {
    const pool = predicted.map((q, i) => i).filter((i) => TEST[i][1] === a && predicted[i] === p);
    if (!pool.length) return;
    const i = pool[Math.floor(Math.random() * pool.length)];
    setCell([a, p]);
    setPicked(i);
    setText(TEST[i][0]);
  };

  // every word of the text, marked as a stop word, unknown, or a counted term pulling towards a class
  const display: { w: string; kind: 'stop' | 'unknown' | 'term'; c?: number }[] = [];
  for (const raw of text.toLowerCase().match(WORD) ?? []) {
    if (STOP_WORDS.has(raw)) display.push({ w: raw, kind: 'stop' });
    else if (!TERM_INDEX.has(raw)) display.push({ w: raw, kind: 'unknown' });
    else {
      const t = TERM_INDEX.get(raw)!;
      const lik = CLASSES.map((_, c) => model.logLik[c][t]);
      display.push({ w: raw, kind: 'term', c: argmax(lik) });
    }
  }

  return (
    <div className="playground">
      <textarea className="nb-input" rows={2} value={text} onChange={(e) => { setText(e.target.value); setPicked(null); }} aria-label="Tweet to classify" />
      <p className="nb-tokens">
        {display.map((d, i) => (
          <span key={i} className={`nb-tok ${d.kind}${d.c !== undefined ? ` s${d.c}` : ''}`} title={d.kind === 'stop' ? 'stop word: removed' : d.kind === 'unknown' ? 'never in the training tweets: ignored' : `pulls hardest towards ${CLASSES[d.c!]}`}>{d.w}</span>
        ))}
      </p>
      <ul className="legend">
        {CLASSES.map((c, i) => <li key={c}><span className={`swatch box solid s${i}`} />pulls towards {c}</li>)}
        <li><span className="nb-tok stop">stop</span> stop word, dropped</li>
        <li><span className="nb-tok unknown">unseen</span> not in the vocabulary, ignored</li>
      </ul>

      <div className="knn-body">
        <div>
          <table className="frontier metric-table nb-terms">
            <thead>
              <tr><th>term</th>{CLASSES.map((c, i) => <th key={c} className={`s${i}`}>{c}</th>)}<th>counts</th></tr>
            </thead>
            <tbody>
              <tr className="nb-prior"><td>log prior</td>{model.logPrior.map((p, c) => <td key={c}>{fmt(p)}</td>)}<td /></tr>
              {known.map((t, i) => {
                const lik = CLASSES.map((_, c) => model.logLik[c][t.index!]);
                const best = argmax(lik);
                return (
                  <tr key={`${t.word}${i}`}>
                    <td>{t.word}</td>
                    {lik.map((v, c) => <td key={c} className={c === best ? `best s${c}` : ''}>{fmt(v)}</td>)}
                    <td className="muted nb-nowrap">{CLASSES.map((_, c) => TOTALS[c][t.index!]).join(' / ')}</td>
                  </tr>
                );
              })}
              <tr className="nb-total"><td>total</td>{scores.map((s, c) => <td key={c} className={c === winner ? `best s${c}` : ''}>{s.toFixed(2)}</td>)}<td /></tr>
            </tbody>
          </table>
          <ul className="vote-bars">
            {CLASSES.map((c, i) => (
              <li key={c} className={`s${i}${i === winner ? ' win' : ''}`}>
                <span>{c}</span>
                <span className="vb"><span style={{ width: `${100 * post[i]}%` }} /></span>
                <span className="vv">{post[i].toFixed(3)}</span>
              </li>
            ))}
          </ul>
          <p className={`now${truth === null ? '' : truth === winner ? ' goal' : ' fail'}`}>
            Predicted <b>{CLASSES[winner]}</b>
            {truth !== null && <> · labelled <b>{CLASSES[truth]}</b>{truth === winner ? ': right' : ': a mistake'}</>}
            {!known.length && ' (no known words: only the prior speaks, and it says negative)'}
          </p>
        </div>
        <div>
          <h4 className="small-heading">The {TEST.length.toLocaleString('en')} test tweets <span className="muted">· click a cell for a tweet from it</span></h4>
          <table className="cm nb-cm">
            <thead><tr><th className="small">actual ↓<br />predicted →</th>{CLASSES.map((c) => <th key={c}>{c}</th>)}<th>recall</th></tr></thead>
            <tbody>
              {matrix.map((row, a) => (
                <tr key={a}>
                  <th>{CLASSES[a]}</th>
                  {row.map((v, p) => (
                    <td key={p} className={`${a === p ? 'hit' : 'miss'}${cell && cell[0] === a && cell[1] === p ? ' on' : ''}`}>
                      <button type="button" onClick={() => pick(a, p)} disabled={!v}>{v}</button>
                    </td>
                  ))}
                  <td>{(row[a] / row.reduce((x, y) => x + y, 0)).toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="stats">
            <span>accuracy <b>{accuracy.toFixed(4)}</b></span>
            <span>always “negative” <b>{(matrix[0].reduce((x, y) => x + y, 0) / TEST.length).toFixed(4)}</b></span>
          </p>
          <p className="muted small-text">
            Read the rows. Nearly every negative tweet is found, and most neutral ones are called negative too: the model has learned that
            complaining is what people do at airlines, which is true of 63% of the training tweets. Pull a few neutral → negative tweets and
            look at which words did it.
          </p>
        </div>
      </div>
    </div>
  );
}
