import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { Deck, type Slide } from './Deck';
import BayesGrid from './BayesGrid';
import PlayTennis from './PlayTennis';
import Underflow from './Underflow';

/* The slides for topic 08, following the page: one idea per slide, with the page's widgets. */

const SLIDES = (notes: string, quiz: string): Slide[] => [
  {
    id: 'slide-cover',
    title: 'Naive Bayes',
    cover: true,
    content: (
      <>
        <p className="sl-eyebrow">Topic 08 · Artificial Intelligence</p>
        <p className="sl-lede">
          Estimate from counts how likely each class is to produce what we see, and pick the most probable one. A false
          assumption, a lot of counting, and a classifier that is still the first thing to try on text.
        </p>
        <p className="muted small">← → to move · F for full screen · Esc back to the notes</p>
      </>
    ),
  },
  {
    id: 'slide-bayes',
    title: 'Bayes’ rule: the cancer test',
    badge: 'Try it',
    lede: 'P(cancer) = 0.008, P(+ | cancer) = 0.98, P(− | ¬cancer) = 0.97. A patient tests positive. Count it out on ten thousand people.',
    content: <BayesGrid />,
  },
  {
    id: 'slide-map',
    title: 'MAP and ML',
    content: (
      <>
        <pre>
          <code>{`h_MAP = argmax_h  P(D | h) · P(h)        P(D) is the same for every h
h_ML  = argmax_h  P(D | h)               every hypothesis equally likely a priori

cancer:   0.98 · 0.008 = 0.0078
¬cancer:  0.03 · 0.992 = 0.0298     h_MAP = ¬cancer,  h_ML = cancer,  P(cancer | +) = 0.21`}</code>
        </pre>
        <p className="callout">No hypothesis is accepted or rejected outright: the data only makes each more or less probable, starting from its prior.</p>
      </>
    ),
  },
  {
    id: 'slide-independence',
    title: 'Conditional independence',
    content: (
      <>
        <pre>
          <code>{`Pr[toothache ∧ catch | Cavity] = Pr[toothache | Cavity] · Pr[catch | Cavity]`}</code>
        </pre>
        <div className="sl-cols">
          <div className="sl-card">
            <h3>Not independent</h3>
            <p>A toothache makes a cavity likelier, and a cavity makes the probe catch: the two effects are linked.</p>
          </div>
          <div className="sl-card">
            <h3>Independent given the cause</h3>
            <p>Once you know whether there is a cavity, the link is gone. One cause, several effects: the shape of naive Bayes.</p>
          </div>
        </div>
      </>
    ),
  },
  {
    id: 'slide-model',
    title: 'The naive Bayes classifier',
    content: (
      <>
        <pre>
          <code>{`v_MAP = argmax_v  P(a1, …, an | v) · P(v)                 one probability per combination: hopeless
v_NB  = argmax_v  P(v) · P(a1 | v) · P(a2 | v) · … · P(an | v)     naive: independent given the class`}</code>
        </pre>
        <ul>
          <li>The number of terms P(aᵢ | v) is the number of attribute values times the number of classes.</li>
          <li><b>Learning is counting</b>: P(v) is a class’s share of the examples, P(aᵢ | v) a fraction within the class.</li>
          <li>No search through a hypothesis space. When the assumption holds, v<sub>NB</sub> is the MAP classification.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'slide-wrong',
    title: 'Wrong probabilities, right ranking',
    content: (
      <div className="sl-cols">
        <div className="sl-card">
          <h3>The numbers are wrong</h3>
          <p>“first” and “quarter” are not independent. Correlated words are the same evidence counted twice: the posterior is pushed towards 0 or 1.</p>
        </div>
        <div className="sl-card">
          <h3>The argmax is often right</h3>
          <p>Classification only needs the largest score, and the order survives what ruins the values.</p>
        </div>
        <p className="callout" style={{ gridColumn: '1 / -1' }}>Spam filtering: yes. Deciding on an appendectomy: use a better model.</p>
      </div>
    ),
  },
  {
    id: 'slide-hand',
    title: 'PlayTennis, by hand',
    badge: 'Try it',
    lede: '⟨Sunny, Cool, High, Strong⟩: 9/14 · 2/9 · 3/9 · 3/9 · 3/9 = 0.0053 against 5/14 · 3/5 · 1/5 · 4/5 · 3/5 = 0.0206, so no, with 0.795. Then try the Overcast day with m = 0.',
    content: <PlayTennis />,
  },
  {
    id: 'slide-smoothing',
    title: 'Zero counts and the m-estimate',
    content: (
      <>
        <pre>
          <code>{`P(a_i | v) = (n_c + m·p) / (n + m)       p = 1/K: a uniform prior over the K values
m = 0  →  n_c / n                         the plain fraction
m = K  →  (n_c + 1) / (n + K)             Laplace, add-one, sklearn's alpha = 1`}</code>
        </pre>
        <ul>
          <li>⟨Overcast, Hot, High, Strong⟩: no “no” day was Overcast, so P(Overcast | no) = 0/5 and one zero cancels all the other evidence.</li>
          <li>m is the number of virtual examples, spread by p. Laplace’s sunrise: N days without a failure gives 1/(N + 2), not 0.</li>
          <li>m is a hyperparameter: chosen by cross-validation, never on the test set.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'slide-logs',
    title: 'Products underflow; sums of logs do not',
    badge: 'Try it',
    lede: 'log is increasing, so the argmax of log Pr[c] + Σ log Pr[eᵢ | c] is the same, and it never reaches zero.',
    content: <Underflow />,
  },
  {
    id: 'slide-text',
    title: 'Text classification',
    content: (
      <>
        <ul>
          <li>One attribute per word position, its value the word: 2 classes · 111 positions · 50,000 words ≈ 10⁷ probabilities.</li>
          <li>Assume the position does not matter: 2 · 50,000 probabilities P(w | v), a bag of words.</li>
        </ul>
        <pre>
          <code>{`P(v_j)      = |docs_j| / |Examples|
P(w_k | v_j) = (n_k + 1) / (n + |Vocabulary|)       the m-estimate with p = 1/|Vocabulary|, m = |Vocabulary|
v_NB        = argmax_v_j  log P(v_j) + Σ over positions of log P(a_i | v_j)`}</code>
        </pre>
        <p className="callout">Joachims (1996): 20 newsgroups, 20,000 articles, 89% accuracy.</p>
      </>
    ),
  },
  {
    id: 'slide-homework',
    title: 'For the homework: votes and “?”',
    content: (
      <>
        <p>16 votes per member of Congress, each yes, no or “?”: PlayTennis with 16 attributes, one probability per value per class, smoothed with the m-estimate.</p>
        <div className="sl-cols sl-cols-3">
          <div className="sl-card"><h3>A value of its own</h3><p>“?” means neither yes nor no: a choice, so K = 3.</p></div>
          <div className="sl-card"><h3>Impute</h3><p>Fill with the most common vote on that bill, from the training set only.</p></div>
          <div className="sl-card"><h3>Skip the term</h3><p>The score is a sum; drop that vote’s term for that member.</p></div>
        </div>
        <p className="callout">Never fill from the labels: the most common vote <i>within the same party</i> uses the answer to build the question.</p>
        <p className="sl-links">
          <a href={notes}>The notes for topic 08</a> · <a href={quiz}>Quiz</a>
        </p>
      </>
    ),
  },
];

export default function Topic08Deck({ notes, quiz }: { notes: string; quiz: string }): ReactElement {
  const slides = useMemo(() => SLIDES(notes, quiz), [notes, quiz]);
  return <Deck title="Topic 08 · Naive Bayes" slides={slides} notes={notes} />;
}
