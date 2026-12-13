import { useState } from 'react';
import { posterior } from '../lib/nb';
import { DOCS, DOCS_PER_CLASS, N_K, TEXT_CLASSES, TEXT_J, TEXT_MODEL, VOCABULARY, words } from '../data/textToy';

/* The lecture's text algorithm on five documents. Left, learning: each class's documents are
   concatenated into Text_j, n counts its word positions, and every vocabulary word gets
   (n_k + 1) / (n + |Vocabulary|). Hover a word to see where it was counted. Right, classifying: each
   position of the new document whose word is in the vocabulary contributes one factor. */

const PRESETS = ['machine learning today', 'the weather was nice', 'learning the match'];
const V = VOCABULARY.length;
const KC = ['k1', 'k0'];

export default function TextLearn() {
  const [hover, setHover] = useState<string | null>(null);
  const [text, setText] = useState(PRESETS[0]);
  const toks = words(text);
  const kept = toks.map((w) => VOCABULARY.indexOf(w));
  const products = [0, 1].map((c) => kept.reduce((p, k) => (k < 0 ? p : p * Math.exp(TEXT_MODEL.logLik[c][k])), DOCS_PER_CLASS[c] / DOCS.length));
  const post = posterior(products.map(Math.log));
  const winner = products[0] >= products[1] ? 0 : 1;

  return (
    <div className="playground">
      <div className="knn-body nb-text">
        <div>
          <p className="nb-step"><b>1 · Learn.</b> |Examples| = {DOCS.length}, |Vocabulary| = {V}</p>
          <div className="nb-bags">
            {TEXT_CLASSES.map((name, c) => (
              <div key={name} className={`nb-bag ${KC[c]}`}>
                <p className="nb-bag-head"><b>{name}</b> · P(v) = {DOCS_PER_CLASS[c]}/{DOCS.length}</p>
                {DOCS.filter(([, y]) => y === c).map(([d]) => (
                  <p key={d} className="nb-docline">{words(d).map((w, i) => <span key={i} className={`nb-tok${w === hover ? ' term' : ''}`}>{w}</span>)}</p>
                ))}
                <p className="muted small-text">Text<sub>j</sub>: n = <b>{TEXT_J[c].length}</b> word positions</p>
              </div>
            ))}
          </div>
          <table className="frontier metric-table nb-terms nb-vocab-table">
            <thead>
              <tr>
                <th>w<sub>k</sub></th>
                {TEXT_CLASSES.map((name, c) => <th key={name} colSpan={2} className={`nb-group ${KC[c]}`}>P(w | {name})</th>)}
              </tr>
            </thead>
            <tbody>
              {VOCABULARY.map((w, k) => (
                <tr key={w} className={w === hover ? 'on' : ''} onMouseEnter={() => setHover(w)} onMouseLeave={() => setHover(null)}>
                  <td>{w}</td>
                  {[0, 1].map((c) => [
                    <td key={`f${c}`}>({N_K[c][k]}+1)/({TEXT_J[c].length}+{V})</td>,
                    <td key={`v${c}`}>{Math.exp(TEXT_MODEL.logLik[c][k]).toFixed(3)}</td>,
                  ])}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <p className="nb-step"><b>2 · Classify.</b> Only positions whose word is in the vocabulary count.</p>
          <input className="nb-input" value={text} onChange={(e) => setText(e.target.value)} aria-label="Document to classify" />
          <p className="nb-tokens">
            {PRESETS.map((p) => <button key={p} type="button" className="btn ghost small" onClick={() => setText(p)}>“{p}”</button>)}
          </p>
          <table className="frontier metric-table nb-terms">
            <thead>
              <tr><th>position</th>{TEXT_CLASSES.map((name, c) => <th key={name} className={`nb-group ${KC[c]}`}>{name}</th>)}</tr>
            </thead>
            <tbody>
              <tr className="nb-prior"><td>P(v)</td>{[0, 1].map((c) => <td key={c}>{DOCS_PER_CLASS[c]}/{DOCS.length}</td>)}</tr>
              {toks.map((w, i) => kept[i] < 0
                ? <tr key={i} className="absent"><td>a<sub>{i + 1}</sub> = {w}</td><td colSpan={2}>not in the vocabulary: skipped</td></tr>
                : (
                  <tr key={i} onMouseEnter={() => setHover(w)} onMouseLeave={() => setHover(null)}>
                    <td>a<sub>{i + 1}</sub> = {w}</td>
                    {[0, 1].map((c) => <td key={c}>({N_K[c][kept[i]]}+1)/({TEXT_J[c].length}+{V})</td>)}
                  </tr>
                ))}
              <tr className="nb-total"><td>product</td>{products.map((p, c) => <td key={c}>{p.toExponential(2)}</td>)}</tr>
            </tbody>
          </table>
          <ul className="vote-bars">
            {[0, 1].map((c) => (
              <li key={c} className={`${KC[c]}${c === winner ? ' win' : ''}`}>
                <span>{TEXT_CLASSES[c]}</span>
                <span className="vb"><span style={{ width: `${100 * post[c]}%` }} /></span>
                <span className="vv">{post[c].toFixed(3)}</span>
              </li>
            ))}
          </ul>
          <p className="muted small-text">
            The same word gets the same probability at every position: that is the second assumption, and why a document is
            just a bag of words. In code the product is a sum of logs.
          </p>
        </div>
      </div>
    </div>
  );
}
