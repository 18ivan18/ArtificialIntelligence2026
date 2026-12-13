import { useMemo, useState } from 'react';
import { assignFolds } from '../lib/knn';
import { CLASSES, LABELS, TRAIN } from '../data/wineData';
import ref from '../lib/__fixtures__/knn.json';

/* Ten folds, dealt plainly (shuffle, cut into blocks) or stratified (each class dealt round-robin).
   On the wine training set the difference is a few bottles; on the notebook's imbalanced set,
   where 12 of 142 bottles are positive, a plain split leaves some folds with no positive at all. */

const DATASETS = {
  wine: { label: 'wine training set: 142 bottles, 3 cultivars', labels: TRAIN.map((i) => LABELS[i]), names: CLASSES },
  rare: { label: 'imbalanced: 142 bottles, 12 positive', labels: ref.rare.subset.map((i: number) => (LABELS[i] === 2 ? 1 : 0)), names: ['negative', 'positive'] },
};
type Key = keyof typeof DATASETS;
const FOLDS = 10;

export default function FoldsView() {
  const [data, setData] = useState<Key>('rare');
  const [stratified, setStratified] = useState(false);
  const [seed, setSeed] = useState(1);
  const d = DATASETS[data];
  const fold = useMemo(() => assignFolds(d.labels, FOLDS, seed, stratified), [data, stratified, seed]);
  const classes = d.names.length;
  const rows = Array.from({ length: FOLDS }, (_, f) => {
    const members = d.labels.filter((_, i) => fold[i] === f).sort((a, b) => a - b);
    return { members, counts: Array.from({ length: classes }, (_, c) => members.filter((l) => l === c).length) };
  });
  const missing = rows.filter((r) => r.counts.some((c) => c === 0)).length;
  const share = Array.from({ length: classes }, (_, c) => d.labels.filter((l) => l === c).length / d.labels.length);

  return (
    <div className="playground">
      <div className="pg-options">
        <div className="segmented" role="radiogroup" aria-label="Dataset">
          {(Object.keys(DATASETS) as Key[]).map((k) => <button key={k} type="button" role="radio" aria-checked={k === data} onClick={() => setData(k)}>{DATASETS[k].label}</button>)}
        </div>
        <div className="segmented" role="radiogroup" aria-label="Folds">
          <button type="button" role="radio" aria-checked={!stratified} onClick={() => setStratified(false)}>plain</button>
          <button type="button" role="radio" aria-checked={stratified} onClick={() => setStratified(true)}>stratified</button>
        </div>
        <button type="button" className="btn" onClick={() => setSeed((s) => s + 1)}>reshuffle</button>
      </div>
      <div className="fold-grid">
        {rows.map((r, f) => (
          <div key={f} className={`fold-row${r.counts.some((c) => c === 0) ? ' missing' : ''}`}>
            <span>fold {f + 1}</span>
            <span className="fold-cells">{r.members.map((l, i) => <span key={i} className={`k${data === 'rare' ? (l ? 1 : 0) : l}`} />)}</span>
            <span>{r.counts.join(' / ')}</span>
          </div>
        ))}
      </div>
      <ul className="legend">
        {d.names.map((n, c) => <li key={n} className={`k${c}`}><span className="swatch dot" />{n} ({(share[c] * 100).toFixed(1)}% of the set)</li>)}
      </ul>
      <p className={`now ${missing ? 'fail' : 'goal'}`}>
        {missing
          ? `${missing} of the ${FOLDS} folds ${missing === 1 ? 'has' : 'have'} no ${data === 'rare' ? 'positive bottle' : 'bottle of some cultivar'} at all. Tested on such a fold, a model that never predicts that class looks perfect, and its recall cannot even be computed.`
          : stratified
            ? 'Stratified: every fold holds the same mix as the whole set, to within one bottle per class.'
            : 'No fold is missing a class this time, but the mix still varies from fold to fold. Reshuffle a few times.'}
      </p>
    </div>
  );
}
