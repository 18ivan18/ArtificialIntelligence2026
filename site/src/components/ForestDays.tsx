import { useState, type ReactElement } from 'react';
import { WEATHER, WEATHER_ATTRIBUTES } from '../data/weather';
import { forestLeaves, growForest, pathOf, voteOf, type ForestNode } from '../lib/forest';

/* A random forest on the fourteen days, tree by tree: the days it drew, the two attributes every box
   was offered, and its vote on one new day. The seed is fixed, so everybody sees the same forest. */

const NEW_DAY = { outlook: 'sunny', temperature: 'cool', humidity: 'high', wind: 'strong' };
const FOREST = growForest(WEATHER, WEATHER_ATTRIBUTES, 'play', 101, 7);
const SHOWN = 5;
const VOTES = FOREST.map((t) => voteOf(t, NEW_DAY));
const count = (votes: string[], answer: string) => votes.filter((v) => v === answer).length;

const SLOT = 122, ROW = 88, BOX = { w: 112, h: 46 }, WIDTH = SLOT * 6, HEIGHT = 8 + ROW * 3 + BOX.h + 6;

function Drawing({ root, label }: { root: ForestNode; label: string }): ReactElement {
  const place = new Map<string, { x: number; y: number }>();
  let slot = (6 - forestLeaves(root)) / 2;
  (function put(n: ForestNode): number {
    const xs = n.kids.map(put);
    const x = xs.length ? (xs[0] + xs.at(-1)!) / 2 : SLOT * (slot++ + 0.5);
    place.set(n.id, { x, y: 8 + ROW * n.depth });
    return x;
  })(root);
  const path = new Set(pathOf(root, NEW_DAY).map((n) => n.id));
  const draw = (n: ForestNode): ReactElement => {
    const { x, y } = place.get(n.id)!;
    return (
      <g key={n.id}>
        {n.kids.map((k) => {
          const to = place.get(k.id)!;
          return (
            <g key={k.id}>
              <line className={`st-edge${path.has(k.id) ? ' fd-path' : ''}`} x1={x} y1={y + BOX.h} x2={to.x} y2={to.y} />
              <text className="st-value" x={x + (to.x - x) * 0.6} y={y + BOX.h + (to.y - y - BOX.h) * 0.6 + 3}>{k.value}</text>
            </g>
          );
        })}
        <rect className={`st-box ${n.test ? 'test' : n.says}${path.has(n.id) ? ' judged' : ''}`} x={x - BOX.w / 2} y={y} width={BOX.w} height={BOX.h} rx={n.test ? 8 : 23} />
        <text className="st-name" x={x} y={y + 19}>{n.test ? `${n.test}?` : `say ${n.says}`}</text>
        <text className="st-counts" x={x} y={y + 36}>{n.test ? other(n) : `${n.yes} yes · ${n.no} no`}</text>
        {n.kids.map(draw)}
      </g>
    );
  };
  return <svg className="small-tree gl-tree fd-tree" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>{draw(root)}</svg>;
}

const other = (n: ForestNode) => { const o = n.offered.find((a) => a !== n.test); return o ? `or ${o}` : 'only choice'; };

function List({ n, path }: { n: ForestNode; path: Set<string> }): ReactElement {
  return (
    <li>
      <span className={path.has(n.id) ? 'fd-on' : ''}>
        {n.value && <>{n.value}: </>}
        {n.test ? <><b>{n.test}?</b> <span className="muted">{other(n)}</span></> : <span className={`wd-cls ${n.says}`}>say {n.says}</span>}
      </span>
      {n.kids.length > 0 && <ul>{n.kids.map((k) => <List key={k.id} n={k} path={path} />)}</ul>}
    </li>
  );
}

export default function ForestDays() {
  const [grown, setGrown] = useState(1);
  const [at, setAt] = useState(0);
  const [all, setAll] = useState(false);
  const tree = FOREST[at];
  const missing = tree.times.filter((t) => t === 0).length;
  const votes = all ? VOTES : VOTES.slice(0, grown);
  const no = count(votes, 'no'), yes = votes.length - no;
  return (
    <div className="playground fd">
      <div className="fd-a">
      <p className="re-question">Will we play on a new day: <b>{NEW_DAY.outlook}, {NEW_DAY.temperature}, {NEW_DAY.humidity} humidity, {NEW_DAY.wind} wind</b>?</p>
      <div className="fd-votes" role="group" aria-label="The trees and their votes">
        {FOREST.slice(0, SHOWN).map((_, i) => (
          <button key={i} type="button" className={`fd-vote ${i < grown ? VOTES[i] : ''}`} aria-pressed={i === at} disabled={i >= grown} onClick={() => setAt(i)}>
            tree {i + 1}<b>{i < grown ? VOTES[i] : '?'}</b>
          </button>
        ))}
      </div>

      <p className="fd-step"><b>1. Draw 14 days, putting each one back.</b> Tree {at + 1} never sees {missing} of them.</p>
      <div className="fd-days">
        {WEATHER.map((d, i) => (
          <span key={i} className={`fd-day${tree.times[i] ? '' : ' out'}`}>
            <span className={`re-dot ${d.play}`}>{d.play === 'yes' ? 'Y' : 'N'}</span>
            <span>D{i + 1}</span>
            <b>{tree.times[i] ? `×${tree.times[i]}` : '–'}</b>
          </span>
        ))}
      </div>

      </div>
      <div className="fd-b">
      <p className="fd-step"><b>2. Grow a tree on them.</b> Each box is offered two random attributes and asks about the better one; “or …” is the one that lost.</p>
      <Drawing root={tree.root} label={`Tree ${at + 1}, which says ${VOTES[at]} for the new day`} />
      <ul className="gl-list"><List n={tree.root} path={new Set(pathOf(tree.root, NEW_DAY).map((n) => n.id))} /></ul>

      </div>
      <div className="fd-c">
      <p className="fd-step" aria-live="polite"><b>3. Vote.</b> {all ? `All ${FOREST.length} trees have voted.` : <>Tree {at + 1} sends the new day down the marked path and says <b className={`wd-cls ${VOTES[at]}`}>{VOTES[at]}</b>.</>}{' '}
        {votes.length > 1 && <>{all ? 'The result' : 'So far'}: {no} no, {yes} yes. {no === yes ? 'A tie.' : <>The forest of {votes.length} says <b>{no > yes ? 'no' : 'yes'}</b>.</>}</>}
      </p>
      <div className="fd-bar" aria-hidden="true">{no > 0 && <span className="no" style={{ flexGrow: no }}>{no}</span>}{yes > 0 && <span className="yes" style={{ flexGrow: yes }}>{yes}</span>}</div>
      <div className="lt-buttons">
        {grown < SHOWN
          ? <button type="button" className="btn primary" onClick={() => { setAt(grown); setGrown(grown + 1); }}>Grow the next tree</button>
          : !all ? <button type="button" className="btn primary" onClick={() => setAll(true)}>Grow {FOREST.length - SHOWN} more</button>
            : <button type="button" className="btn primary" onClick={() => { setGrown(1); setAt(0); setAll(false); }}>Start again</button>}
      </div>
      </div>
    </div>
  );
}
