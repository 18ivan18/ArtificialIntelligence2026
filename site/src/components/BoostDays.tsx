import { useState } from 'react';
import { WEATHER, WEATHER_ATTRIBUTES } from '../data/weather';
import { boostDays, stumpSays, teamVote } from '../lib/boostDays';

/* AdaBoost on the fourteen days. Every day is a ball as large as its weight, dropped into the branch
   of a one-question tree. The mistakes grow, the next question is chosen, and at the end they vote. */

const ROUNDS = boostDays(WEATHER, WEATHER_ATTRIBUTES, 'play', 3);
const LAST = ROUNDS.length * 2;
const COUNT = ['four', 'four', 'six'];
const size = (w: number) => Math.round(32 * Math.sqrt(w * WEATHER.length));
const pct = (w: number) => `${Math.round(w * 100)}%`;
const question = (k: number) => `${ROUNDS[k].stump.attribute} = ${ROUNDS[k].stump.value}`;

export default function BoostDays() {
  const [at, setAt] = useState(0);
  const k = Math.floor(at / 2), grown = at % 2 === 1;
  const nav = (
    <div className="lt-buttons">
      <button type="button" className="btn" disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button>
      {at < LAST
        ? <button type="button" className="btn primary" onClick={() => setAt(at + 1)}>{!grown ? 'Make the mistakes heavier' : at + 1 === LAST ? 'Let the three vote' : 'Ask the next question'}</button>
        : <button type="button" className="btn primary" onClick={() => setAt(0)}>Start again</button>}
    </div>
  );

  if (at === LAST) {
    const right = WEATHER.filter((r) => (teamVote(ROUNDS, r) > 0 ? 'yes' : 'no') === r.play).length;
    return (
      <div className="playground">
        <p className="re-step">The vote</p>
        <p className="re-question">Alone the three get {ROUNDS.map((r) => r.wrong.filter((w) => !w).length).join(', ')} of 14 right. <b>Together they get {right}.</b></p>
        <table className="frontier bd-votes">
          <thead><tr><th>day</th>{ROUNDS.map((r, i) => <th key={i}>{question(i)}?<br /><span>say {r.say.toFixed(2)}</span></th>)}<th>sum</th><th>team</th><th>really</th></tr></thead>
          <tbody>
            {WEATHER.map((r, i) => {
              const v = teamVote(ROUNDS, r), team = v > 0 ? 'yes' : 'no';
              return (
                <tr key={i} className={team === r.play ? '' : 'miss'}>
                  <td>D{i + 1}</td>
                  {ROUNDS.map((m, j) => { const a = stumpSays(m.stump, r); return <td key={j} className={`wd-cls ${a}`}>{a}</td>; })}
                  <td>{v > 0 ? '+' : '−'}{Math.abs(v).toFixed(2)}</td>
                  <td className={`wd-cls ${team}`}>{team}</td>
                  <td className="bd-really">{r.play} {team === r.play ? '✓' : '✗'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted small-text">Each “yes” adds that tree’s say and each “no” subtracts it. Above zero, the team says yes.</p>
        {nav}
      </div>
    );
  }

  const r = ROUNDS[k], s = r.stump;
  const w = grown ? r.after : r.before;
  const missed = r.wrong.filter(Boolean).length;
  return (
    <div className="playground">
      <p className="re-step">Tree {k + 1} of {ROUNDS.length}</p>
      <p className="re-question">
        {!grown ? (k === 0 ? 'All fourteen days count the same. Which single question sorts them best?' : 'Big days count more now. Which single question sorts them best?')
          : `The ${COUNT[k]} mistakes get heavier, so ${k + 1 < ROUNDS.length ? 'the next tree' : 'a fourth tree'} would care most about them.`}
      </p>
      <div className="bd-question"><b>{s.attribute} = {s.value}?</b></div>
      <div className="bd-branches">
        {[{ head: 'yes', says: s.then, hit: true }, { head: 'no', says: s.otherwise, hit: false }].map((b) => (
          <div key={b.head} className={`bd-branch ${b.says}`}>
            <p>{b.head} → say <b>{b.says}</b></p>
            <div className="bd-balls">
              {WEATHER.map((d, i) => (d[s.attribute] === s.value) === b.hit && (
                <span key={i} className="bd-slot">
                  <span className={`bd-ball ${d.play}${r.wrong[i] ? ' wrong' : ''}`} style={{ width: size(w[i]), height: size(w[i]) }} title={`D${i + 1}: really ${d.play}, weight ${(w[i] * 100).toFixed(1)}%`}>{d.play === 'yes' ? 'Y' : 'N'}</span>
                  <span className="bd-id">D{i + 1}{r.wrong[i] && <b> ✗</b>}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="bd-weight">
        <span>weight of the mistakes</span>
        <span className="bd-track"><span style={{ width: `${(grown ? 0.5 : r.error) * 100}%` }} /></span>
        <b>{pct(grown ? 0.5 : r.error)}</b>
      </div>
      <p className="bd-text">
        {grown
          ? <>The mistakes grew until they hold <b>half</b> of all the weight. On these weights this question is no better than a coin flip, so {k + 1 < ROUNDS.length ? 'the next tree has to ask something else.' : 'a fourth tree would have to ask something else. We stop at three.'}</>
          : <>It gets {14 - missed} days right and {missed} wrong (✗). The mistakes hold {pct(r.error)} of the weight, so its say in the final vote is <b>{r.say.toFixed(2)}</b>. The less its mistakes weigh, the louder its voice.</>}
      </p>
      <p className="muted small-text"><span className="re-dot yes">Y</span> <span className="re-dot no">N</span> what really happened. The bigger the ball, the more that day counts.</p>
      {nav}
    </div>
  );
}
