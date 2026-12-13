import { id3, type Tree } from '../lib/dtree';
import { WEATHER, WEATHER_ATTRIBUTES } from '../data/weather';

/* The tree from the fourteen days, read off as rules: one line per root-to-leaf path. The "yes"
   paths joined by OR are the tree as one formula. Computed at build time; no JavaScript. */

type Path = { tests: [string, string][]; label: string };

function paths(tree: Tree, tests: [string, string][] = []): Path[] {
  if (typeof tree === 'string') return [{ tests, label: tree }];
  return tree.branches.flatMap(([v, sub]) => paths(sub, [...tests, [tree.attribute, v]]));
}

export function TreeRules() {
  const all = paths(id3(WEATHER, WEATHER_ATTRIBUTES, 'play').tree);
  const yes = all.filter((p) => p.label === 'yes');
  return (
    <div className="rules">
      <ol className="rules-list">
        {all.map((p, i) => (
          <li key={i} className={p.label}>
            <b>if</b>{' '}
            {p.tests.map(([a, v], k) => (
              <span key={k}>
                {k > 0 && <> <b>and</b> </>}
                <span className="rule-test">{a} = {v}</span>
              </span>
            ))}{' '}
            <b>then</b> <span className={`rule-out ${p.label}`}>{p.label}</span>
          </li>
        ))}
      </ol>
      <p className="rules-or">
        <span className="muted">play = yes exactly when</span>
        {yes.map((p, i) => (
          <span key={i} className="rules-or-line">
            <span className="rules-op">{i === 0 ? '' : 'or'}</span>
            <span>({p.tests.map(([a, v]) => `${a} = ${v}`).join(' and ')})</span>
          </span>
        ))}
      </p>
    </div>
  );
}
