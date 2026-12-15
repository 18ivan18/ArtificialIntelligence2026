import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { Deck, type Slide } from './Deck';
import WeatherDays from './WeatherDays';
import ClassifyDay from './ClassifyDay';
import EntropyExplorer from './EntropyExplorer';
import Id3Trace from './Id3Trace';
import ThresholdSweep from './ThresholdSweep';
import GrowLimits from './GrowLimits';
import ReducedError from './ReducedError';
import LuckTest from './LuckTest';
import LeafPrice from './LeafPrice';
import BoostDays from './BoostDays';
import ForestDays from './ForestDays';
import PruneDays from './PruneDays';
import { XorGains } from './XorGains';
import { TreeRules } from './TreeRules';
import { TreeFamily } from './TreeFamily';
import { ADABOOST, LEARN_DECISION_TREE, Pseudocode } from './Pseudocode';

/* The slides for topic 09, following the page: one idea per slide, with the page's widgets. */

const SLIDES = (notes: string, quiz: string): Slide[] => [
  {
    id: 'slide-cover',
    title: 'Decision Trees',
    cover: true,
    content: (
      <>
        <p className="sl-eyebrow">Topic 09 · Artificial Intelligence</p>
        <p className="sl-lede">
          A sequence of yes-or-no tests, where the path an example takes is the explanation of the answer. Grown greedily by
          information gain, pruned so it does not memorise, and the raw material of the best ensembles.
        </p>
        <p className="muted small">← → to move · F for full screen · Esc back to the notes</p>
      </>
    ),
  },
  {
    id: 'slide-data',
    title: 'Fourteen days',
    badge: 'Try it',
    lede: 'Four attributes, 9 yes and 5 no. Group by an attribute: the purer the groups, the more it tells you. Outlook = overcast is already pure.',
    content: <WeatherDays />,
  },
  {
    id: 'slide-representation',
    title: 'The representation',
    badge: 'Try it',
    lede: 'Internal nodes test an attribute, branches are its values, leaves carry the answer. Prediction costs the depth of the tree.',
    content: <ClassifyDay />,
  },
  {
    id: 'slide-rules',
    title: 'A tree is a set of rules',
    content: (
      <>
        <TreeRules />
        <ul>
          <li>Any Boolean function can be written as a tree, in the worst case one leaf per row of its truth table.</li>
        </ul>
        <p className="callout">So a tree that memorises the training set always exists. The learner has to be stopped from finding it.</p>
      </>
    ),
  },
  {
    id: 'slide-entropy',
    title: 'Entropy',
    badge: 'Try it',
    lede: 'H(V) = −Σ P(vₖ) log₂ P(vₖ). Fair coin 1 bit, 75/25 coin 0.81, a die 2.58. The dashed line is Gini, 1 − Σ pᵢ².',
    content: <EntropyExplorer />,
  },
  {
    id: 'slide-gain',
    title: 'Information gain',
    content: (
      <>
        <pre>
          <code>{`Remainder(A) = Σₖ (pₖ + nₖ)/(p + n) · B(pₖ/(pₖ + nₖ))
Gain(A)      = B(p/(p + n)) − Remainder(A)`}</code>
        </pre>
        <div className="sl-cols">
          <table>
            <thead><tr><th>attribute</th><th>gain (bits)</th></tr></thead>
            <tbody>
              <tr><td><b>outlook</b></td><td><b>0.2467</b></td></tr>
              <tr><td>humidity</td><td>0.1518</td></tr>
              <tr><td>wind</td><td>0.0481</td></tr>
              <tr><td>temperature</td><td>0.0292</td></tr>
            </tbody>
          </table>
          <div className="sl-card">
            <h3>Fourteen days, 9 yes and 5 no</h3>
            <p>B(9/14) = 0.9403 bits to start with. Outlook removes the most and becomes the root; temperature buys almost nothing, which is how trees ignore junk.</p>
          </div>
        </div>
      </>
    ),
  },
  {
    id: 'slide-id3',
    title: 'ID3, node by node',
    badge: 'Try it',
    lede: 'Overcast is pure and becomes a leaf. Sunny and rain ask again, on their own rows: humidity under sunny, wind under rain. Tick “add a day ID” to see the many-valued trap.',
    content: <Id3Trace />,
  },
  {
    id: 'slide-algorithm',
    title: 'The algorithm',
    lede: 'Greedy: pick the best attribute now, split, and never reconsider.',
    content: <Pseudocode signature="function LEARN-DECISION-TREE(examples, attributes, parent_examples) returns a tree" lines={LEARN_DECISION_TREE} />,
  },
  {
    id: 'slide-family',
    title: 'ID3, C4.5 and CART',
    lede: 'One recursion, three well-known algorithms: they differ in how a split is scored and what they add on top.',
    content: <TreeFamily />,
  },
  {
    id: 'slide-continuous',
    title: 'Continuous attributes',
    badge: 'Try it',
    lede: 'A split point test A ≤ t. Sort, sweep, and test only between two different labels. Humidity ≤ 82.5 gains 0.1518, exactly the high / normal split.',
    content: <ThresholdSweep />,
  },
  {
    id: 'slide-attributes',
    title: 'Attributes in practice',
    content: (
      <div className="sl-cols sl-cols-3">
        <div className="sl-card"><h3>Many values</h3><p>A day ID gains the full 0.9403 bits and is useless. The gain ratio penalises it; in practice identifiers are left out.</p></div>
        <div className="sl-card"><h3>Missing values</h3><p>“?” as a value of its own, impute the most common value, or send the example down every branch with a fractional weight (C4.5).</p></div>
        <div className="sl-card"><h3>Regression trees</h3><p>Variance instead of entropy; a leaf returns the mean. CART covers both.</p></div>
        <p className="callout" style={{ gridColumn: '1 / -1' }}>Whatever fills a “?”, compute it from the training data only, never from the labels.</p>
      </div>
    ),
  },
  {
    id: 'slide-overfitting',
    title: 'Overfitting',
    content: (
      <>
        <p>A tree grown until every leaf is pure fits the training data perfectly, but its last splits describe accidents, not the pattern.</p>
        <p>Breast cancer, cross-validated: the full tree 92%, a tree stopped at depth 4 <b>93%</b>.</p>
        <p className="callout">Two defences: stop the tree growing (pre-pruning), or grow it fully and cut it back (post-pruning).</p>
      </>
    ),
  },
  {
    id: 'slide-sixty',
    title: 'A bigger example: sixty days',
    badge: 'Try it',
    lede: 'Invented data in the style of the fourteen days. One tree ID3 can grow from them. Click a box to see its days.',
    content: <PruneDays />,
  },
  {
    id: 'slide-prepruning',
    title: 'Pre-pruning: N, K, G',
    badge: 'Try it',
    lede: 'Without limits, 16 leaves. N caps the depth, K the size of a box, G the gain. G is the trap: a 3-day box gains 0.252 bits, the root only 0.222.',
    content: <GrowLimits />,
  },
  {
    id: 'slide-xor',
    title: 'Why not just stop early?',
    content: (
      <>
        <XorGains />
        <p className="callout">A gain threshold sees two useless attributes and stops. Grow first, prune afterwards, and find out what the attributes carry together.</p>
      </>
    ),
  },
  {
    id: 'slide-postpruning',
    title: 'Post-pruning: keep the split, or cut it?',
    content: (
      <>
        <p>Grow the full tree, then judge its splits from the bottom up. Three methods, one decision, three different questions:</p>
        <div className="sl-cols sl-cols-3">
          <div className="sl-card"><h3>E · Reduced-error</h3><p>Does it help on new days?</p></div>
          <div className="sl-card"><h3>X · χ²</h3><p>Could it be luck?</p></div>
          <div className="sl-card"><h3>C · Cost-complexity</h3><p>Is it worth the price of its leaves?</p></div>
        </div>
      </>
    ),
  },
  {
    id: 'slide-reduced',
    title: 'E: does it help on new days?',
    badge: 'Try it',
    lede: 'Cut when a single leaf gets at least as many validation days right as the split.',
    content: <ReducedError />,
  },
  {
    id: 'slide-chi2',
    title: 'X: could it be luck?',
    badge: 'Try it',
    lede: 'Cut when luck alone would make a split this uneven more than 5 times in 100.',
    content: <LuckTest />,
  },
  {
    id: 'slide-ccp',
    title: 'C: is it worth the price?',
    badge: 'Try it',
    lede: 'Bill = mistakes + price × leaves. Raise the price, and the split that saves the least goes first.',
    content: <LeafPrice />,
  },
  {
    id: 'slide-which',
    title: 'Which pruning?',
    content: (
      <>
        <table>
          <thead><tr><th /><th>validation set</th><th>sees what is below</th><th>cost</th></tr></thead>
          <tbody>
            <tr><td>N / K / G</td><td>no</td><td>no</td><td>free</td></tr>
            <tr><td>reduced-error (E)</td><td>yes</td><td>yes</td><td>one bottom-up pass</td></tr>
            <tr><td>χ² (X)</td><td>no</td><td>yes</td><td>one bottom-up pass</td></tr>
            <tr><td>cost-complexity (C)</td><td>for choosing α</td><td>yes</td><td>one pass per α</td></tr>
          </tbody>
        </table>
        <p className="callout">Breast cancer with cost-complexity: 17 leaves to 9, test accuracy 0.9298 to 0.9386. Smaller and better.</p>
      </>
    ),
  },
  {
    id: 'slide-ensembles',
    title: 'Ensembles',
    content: (
      <>
        <p>Trees are unstable: a few different examples can change the root. Seventeen independent voters that are each right 75% of the time are right together 98.8% of the time, but only if their mistakes are independent.</p>
        <div className="sl-cols sl-cols-3">
          <div className="sl-card"><h3>Bagging</h3><p>Each tree on N examples drawn with replacement; vote. Reduces variance.</p></div>
          <div className="sl-card"><h3>Random forest</h3><p>Bagging, plus a random √n attributes per split. The homework bonus.</p></div>
          <div className="sl-card"><h3>Boosting</h3><p>Members in sequence, each focused on what the previous ones got wrong.</p></div>
        </div>
      </>
    ),
  },
  {
    id: 'slide-forest',
    title: 'Random forest',
    badge: 'Try it',
    lede: 'Two sources of chance make the trees disagree: the days each tree draws, and the attributes each box is offered.',
    content: <ForestDays />,
  },
  {
    id: 'slide-adaboost',
    title: 'AdaBoost',
    content: <Pseudocode signature="function ADABOOST(examples, L, K) returns a hypothesis" lines={ADABOOST} />,
  },
  {
    id: 'slide-adaboost-trace',
    title: 'Three one-question trees',
    badge: 'Try it',
    lede: 'The fourteen days again. A bigger ball counts more; the mistakes grow, so the next tree cares about them.',
    content: <BoostDays />,
  },
  {
    id: 'slide-homework',
    title: 'For the homework',
    content: (
      <>
        <ul>
          <li>ID3 with information gain on breast-cancer.arff.</li>
          <li>A justified choice for every “?”, computed from the training data.</li>
          <li>At least one of N / K / G and one of E / X / C, selected by the input 0, 1 or 2.</li>
          <li>A stratified 80:20 split, 10-fold cross-validation on the training set, accuracy on the test set.</li>
          <li>Bonus: random forest.</li>
        </ul>
        <p className="callout">A decision tree is a weak model that explains itself; an ensemble of them is a strong model that does not.</p>
        <p className="sl-links">
          <a href={notes}>The notes for topic 09</a> · <a href={quiz}>Quiz</a>
        </p>
      </>
    ),
  },
];

export default function Topic09Deck({ notes, quiz }: { notes: string; quiz: string }): ReactElement {
  const slides = useMemo(() => SLIDES(notes, quiz), [notes, quiz]);
  return <Deck title="Topic 09 · Decision Trees" slides={slides} notes={notes} />;
}
