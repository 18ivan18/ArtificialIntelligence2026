import { useState } from 'react';

/* Bayes' rule as counting, with the lecture's cancer test (lecture 9; Mitchell, Machine Learning,
   §6.2.1). Ten thousand people; a few have the disease; the test flags most of them and a few
   percent of everyone else. Pr[cancer | +] is the share of the sick among everyone flagged: the
   filled squares of the first colour over all the filled squares. */

const COLS = 125, ROWS = 80, N = COLS * ROWS, CELL = 4;

export default function BayesGrid() {
  const [prior, setPrior] = useState(8);          // ‰ of people with the disease
  const [sens, setSens] = useState(980);          // ‰ of the sick the test flags
  const [spec, setSpec] = useState(970);          // ‰ of the healthy the test clears

  const p = prior / 1000, tp = sens / 1000, fp = 1 - spec / 1000;
  const nSick = Math.round(N * p), nWell = N - nSick;
  const sickPos = Math.round(nSick * tp), wellPos = Math.round(nWell * fp);
  const joint = [p * tp, (1 - p) * fp];          // Pr[+ | h]·Pr[h] for cancer, no cancer
  const exact = joint[0] / (joint[0] + joint[1]);
  const map = joint[0] >= joint[1] ? 'cancer' : '¬cancer';
  const ml = tp >= fp ? 'cancer' : '¬cancer';

  // column-major: the sick fill the left columns, the healthy the rest; within each, the positives first
  const cells = Array.from({ length: N }, (_, i) => {
    const sick = i < nSick;
    const j = sick ? i : i - nSick;
    return { sick, pos: sick ? j < sickPos : j < wellPos };
  });

  return (
    <div className="playground">
      <div className="pg-options">
        <label className="param">Pr[cancer] = <b>{p.toFixed(3)}</b>
          <input type="range" min={1} max={300} value={prior} onChange={(e) => setPrior(Number(e.target.value))} />
        </label>
        <label className="param">Pr[+ | cancer] = <b>{tp.toFixed(3)}</b>
          <input type="range" min={500} max={1000} value={sens} onChange={(e) => setSens(Number(e.target.value))} />
        </label>
        <label className="param">Pr[− | ¬cancer] = <b>{(spec / 1000).toFixed(3)}</b>
          <input type="range" min={500} max={1000} value={spec} onChange={(e) => setSpec(Number(e.target.value))} />
        </label>
        <button type="button" className="btn ghost small" onClick={() => { setPrior(8); setSens(980); setSpec(970); }}>the lecture’s numbers</button>
      </div>
      <div className="knn-body">
        <svg className="nb-grid" viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`} role="img"
          aria-label={`${sickPos} sick and ${wellPos} healthy people test positive`}>
          {cells.map((c, i) => (
            <rect key={i} x={Math.floor(i / ROWS) * CELL + 0.5} y={(i % ROWS) * CELL + 0.5} width={CELL - 1} height={CELL - 1}
              className={`${c.sick ? 'k1' : 'k0'}${c.pos ? ' word' : ''}`} />
          ))}
        </svg>
        <div>
          <ul className="legend">
            <li><span className="swatch box k1 solid" />cancer, test positive: <b>{sickPos}</b> of {nSick}</li>
            <li><span className="swatch box k0 solid" />no cancer, test positive: <b>{wellPos}</b> of {nWell}</li>
          </ul>
          <p className="rule nb-formula">
            Pr[+ | cancer]·Pr[cancer] = {tp.toFixed(3)} · {p.toFixed(3)} = <b>{joint[0].toFixed(4)}</b>
            <br />Pr[+ | ¬cancer]·Pr[¬cancer] = {fp.toFixed(3)} · {(1 - p).toFixed(3)} = <b>{joint[1].toFixed(4)}</b>
            <br />Pr[cancer | +] = {joint[0].toFixed(4)} / ({joint[0].toFixed(4)} + {joint[1].toFixed(4)}) = <b>{exact.toFixed(3)}</b>
            <br /><span className="muted">counted: {sickPos} / ({sickPos} + {wellPos}) = {sickPos + wellPos ? (sickPos / (sickPos + wellPos)).toFixed(3) : '—'}</span>
          </p>
          <p className="stats">
            <span>h<sub>MAP</sub> = <b>{map}</b></span>
            <span>h<sub>ML</sub> = <b>{ml}</b></span>
          </p>
          <p className="muted small-text">
            The maximum likelihood hypothesis ignores the prior and asks only which hypothesis makes a positive test likelier:
            {' '}{tp.toFixed(2)} against {fp.toFixed(2)}, so {ml}. The MAP hypothesis weighs that by the prior: {joint[0].toFixed(4)} against
            {' '}{joint[1].toFixed(4)}, so {map}.{map !== ml && <> The few sick people are outnumbered by the many healthy ones with false alarms,
            although the probability of cancer went from {p.toFixed(3)} to {exact.toFixed(2)}.</>}
          </p>
        </div>
      </div>
    </div>
  );
}
