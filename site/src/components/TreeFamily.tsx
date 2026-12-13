/* The three tree learners worth knowing by name, as a short timeline. Static; no JavaScript. */

const FAMILY = [
  { name: 'ID3', when: 'Quinlan, 1986', split: 'information gain', branches: 'one per value', adds: 'categorical attributes only; grows until pure', here: 'this page and the homework' },
  { name: 'C4.5', when: 'Quinlan, 1993', split: 'gain ratio', branches: 'one per value, or A ≤ t', adds: 'continuous attributes, missing values, pruning', here: 'J48 in Weka' },
  { name: 'CART', when: 'Breiman et al., 1984', split: 'Gini (or variance)', branches: 'always two', adds: 'regression trees, cost-complexity pruning', here: 'scikit-learn' },
];

export function TreeFamily() {
  return (
    <div className="tree-family">
      {FAMILY.map((f, i) => (
        <div key={f.name} className="tf-card">
          {i === 1 && <span className="tf-arrow" aria-hidden="true">→</span>}
          <h4>{f.name}</h4>
          <p className="tf-when">{f.when}</p>
          <dl>
            <dt>splits by</dt><dd>{f.split}</dd>
            <dt>branches</dt><dd>{f.branches}</dd>
            <dt>adds</dt><dd>{f.adds}</dd>
            <dt>you meet it in</dt><dd>{f.here}</dd>
          </dl>
        </div>
      ))}
    </div>
  );
}
