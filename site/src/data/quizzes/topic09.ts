import type { Quiz } from '../../lib/quiz';

/* Self-check for topic 09. Every numeric answer is recomputed from the engine in src/lib/quiz.test.ts. */

export const topic09Quiz: Quiz = {
  id: 'topic09',
  title: 'Quiz: decision trees',
  lead: 'A self-check on topic 09: entropy and information gain, the ID3 algorithm, continuous attributes and missing values, overfitting, pre- and post-pruning for the homework, and ensembles. Each task explains its answer once you check.',
  skills: [
    { id: 'entropy', label: 'Entropy and information gain', anchor: 'choosing-the-split' },
    { id: 'algorithm', label: 'The ID3 algorithm', anchor: 'the-algorithm' },
    { id: 'attributes', label: 'Continuous, many-valued and missing', anchor: 'attributes-in-practice' },
    { id: 'overfitting', label: 'Overfitting', anchor: 'overfitting' },
    { id: 'pre', label: 'Pre-pruning', anchor: 'pre-pruning-stopping-early' },
    { id: 'post', label: 'Post-pruning', anchor: 'post-pruning-growing-then-cutting-back' },
    { id: 'ensembles', label: 'Ensembles', anchor: 'ensembles' },
  ],
  tasks: [
    {
      id: 'entropy',
      title: 'How mixed is a set?',
      skill: 'entropy',
      level: 'easy',
      parts: [
        { kind: 'num', points: 2, question: 'A node holds 6 “yes” and 2 “no” examples. What is its entropy, in bits? Three decimals.', answer: 0.811, tolerance: 0.001 },
        {
          kind: 'rows',
          points: 3,
          question: 'What is the entropy of each set?',
          options: ['0 bits', '1 bit', '2 bits'],
          rows: [
            { label: '5 “yes”, 0 “no”', answer: 0 },
            { label: '7 “yes”, 7 “no”', answer: 1 },
            { label: 'four classes, 3 examples of each', answer: 2 },
          ],
        },
      ],
      explain: [
        'B(6/8) = −(0.75 log₂ 0.75 + 0.25 log₂ 0.25) = 0.311 + 0.5 = **0.811** bits.',
        'A pure set has nothing left to learn: 0. An even two-class split is a fair coin: 1 bit. Four equally likely classes need two yes-or-no questions: log₂ 4 = 2 bits.',
      ],
    },
    {
      id: 'gain',
      title: 'Information gain by hand',
      skill: 'entropy',
      level: 'medium',
      intro: ['A node holds 4 positive and 4 negative examples. Attribute A splits it into a branch with 3 positive and 1 negative, and a branch with 1 positive and 3 negative.'],
      parts: [
        { kind: 'num', points: 3, question: 'What is Gain(A), in bits? Three decimals.', answer: 0.189, tolerance: 0.001 },
        {
          kind: 'mc',
          points: 2,
          question: 'On the fourteen PlayTennis days, `temperature` has a gain of only 0.0292 bits. What does that mean for the tree?',
          options: [
            'it is almost never chosen: knowing the temperature tells you very little about the class',
            'it must be removed from the data before learning',
            'it will be chosen last, at the bottom of every branch',
            'the tree will overfit on it',
          ],
          answer: 0,
        },
      ],
      explain: [
        'The node starts at B(4/8) = 1 bit. Each branch has entropy B(3/4) = 0.811 and holds half the examples, so the remainder is 0.811 and the gain is 1 − 0.811 = **0.189** bits.',
        'A low gain is how a tree ignores an attribute without being told to: the greedy choice simply prefers others. ID3 stops a branch when it is pure, so a useless attribute is usually never reached.',
      ],
    },
    {
      id: 'base-cases',
      title: 'When the recursion stops',
      skill: 'algorithm',
      level: 'easy',
      parts: [
        {
          kind: 'rows',
          points: 3,
          question: 'What does LEARN-DECISION-TREE return in each case?',
          options: ['the majority class of the parent’s examples', 'that class', 'the majority class of these examples'],
          rows: [
            { label: 'no examples reach this branch', answer: 0 },
            { label: 'every example here has the same class', answer: 1 },
            { label: 'examples remain, but no attributes are left to test', answer: 2 },
          ],
        },
        {
          kind: 'mc',
          points: 2,
          question: 'Why is the algorithm called greedy?',
          options: [
            'it picks the attribute with the highest gain now and never reconsiders that choice',
            'it tries every possible tree and keeps the best',
            'it always grows the tree to full depth',
            'it uses every attribute once on every path',
          ],
          answer: 0,
        },
      ],
      explain: [
        'An empty branch has no examples to vote, so the parent’s votes are used. A pure set needs no further test. No attributes but mixed labels means identical descriptions with different classes: noise, so the majority is the best available answer.',
        'Searching all trees is hopeless, so ID3 commits to the best-looking split at each node. That is fast, and also why it can miss combinations such as XOR.',
      ],
    },
    {
      id: 'threshold',
      title: 'A continuous attribute',
      skill: 'attributes',
      level: 'medium',
      intro: ['Seven days, sorted by temperature: 64 yes, 65 no, 68 yes, 69 yes, 70 yes, 71 no, 72 no.'],
      parts: [
        { kind: 'num', points: 2, question: 'Of the six midpoints between neighbouring values, how many are worth testing?', answer: 3 },
        { kind: 'num', points: 3, question: 'Which threshold t of the test `temperature ≤ t` has the highest gain?', answer: 70.5, tolerance: 0.001 },
      ],
      explain: [
        'Only a midpoint between two different labels can be the best split: 64|65, 65|68 and 70|71. Between two equal labels, moving the cut can only make one side less pure. That is **3**.',
        'At **70.5** the left side holds 4 yes and 1 no and the right side 2 no, a gain of 0.470 bits. The other two candidates gain 0.128 (64.5) and 0.006 (65.5).',
      ],
    },
    {
      id: 'missing',
      title: 'A missing humidity',
      skill: 'attributes',
      level: 'medium',
      intro: ['In the fourteen PlayTennis days, the humidity of day 9 (sunny, cool, weak wind, “yes”) is replaced by “?”. Humidity’s gain was 0.1518 bits.'],
      parts: [
        { kind: 'num', points: 3, question: 'Treat “?” as a third humidity value. What is the gain of humidity now? Four decimals.', answer: 0.1691, tolerance: 0.0001 },
        {
          kind: 'mc',
          points: 2,
          question: 'Why did the gain go **up**?',
          options: [
            'a value seen once forms a pure branch, so a rare value always looks informative',
            'the missing value carried information about the class',
            'humidity has become more correlated with the class',
            'entropy is undefined for “?”, so it counts as 0',
          ],
          answer: 0,
        },
        {
          kind: 'mc',
          points: 2,
          question: 'Which way of filling “?” makes the measured accuracy dishonest?',
          options: [
            'the most common value among training examples of the same class',
            'the most common value among all training examples',
            'a separate “?” value',
            'sending the example down every branch with a fractional weight',
          ],
          answer: 0,
        },
      ],
      explain: [
        'Humidity now has three branches: high (3 yes, 4 no), normal (5 yes, 1 no) and “?” (1 yes). The single-example branch is pure, so the remainder falls and the gain rises to **0.1691**. This is the many-valued bias in miniature.',
        'Filling by class uses the label to build the features. At test time the label is unknown, so a model that relied on it scores better in evaluation than it ever will in use.',
      ],
    },
    {
      id: 'depth',
      title: 'Choosing the depth',
      skill: 'overfitting',
      level: 'medium',
      intro: [
        'Breast cancer: depth 1 has training accuracy 0.9209 and cross-validated 0.8790; depth 4 has 0.9912 and **0.9295**; depth 8 and the unlimited tree have **1.0000** and 0.9209.',
      ],
      parts: [
        {
          kind: 'mc',
          points: 3,
          question: 'Which depth do you choose, and on what evidence?',
          options: [
            '4: the highest cross-validated accuracy',
            '8: the highest training accuracy',
            'whichever depth scores highest on the test set',
            '1: the simplest tree is always the best',
          ],
          answer: 0,
        },
      ],
      explain: [
        'Training accuracy keeps rising because a deep enough tree can memorise every example. Cross-validated accuracy is the estimate of performance on new data, and it peaks at depth 4. The test set is used once, at the end; choosing on it makes its score optimistic.',
      ],
    },
    {
      id: 'pre-pruning',
      title: 'N, K and G',
      skill: 'pre',
      level: 'easy',
      parts: [
        {
          kind: 'rows',
          points: 3,
          question: 'Which homework constant is each rule?',
          options: ['N', 'K', 'G'],
          rows: [
            { label: 'do not split below a certain depth', answer: 0 },
            { label: 'do not split a node holding fewer than a certain number of examples', answer: 1 },
            { label: 'do not split when the best information gain is below a threshold', answer: 2 },
          ],
        },
        {
          kind: 'mc',
          points: 3,
          question: 'The class is A XOR B. Why does a minimum-gain rule stop at the root?',
          options: [
            'each attribute alone has gain 0, even though the two together determine the class',
            'XOR has too few examples to split',
            'the entropy of the root is 0',
            'it does not: a minimum gain finds XOR in one step',
          ],
          answer: 0,
        },
      ],
      explain: [
        'N is the maximum depth, K the minimum number of examples, G the minimum gain. All three are decided before the node is built, which makes them cheap.',
        'With A alone, each branch is still half yes, half no: gain 0, and the same for B. After splitting on A, B separates the classes perfectly. Pre-pruning cannot see that; growing first and pruning afterwards can.',
      ],
    },
    {
      id: 'chi2',
      title: 'The χ² test',
      skill: 'post',
      level: 'hard',
      intro: ['A test splits a node of 6 positive and 6 negative examples into two leaves. The critical value at α = 0.05 with one degree of freedom is 3.841.'],
      parts: [
        { kind: 'num', points: 3, question: 'The leaves hold 5+/1− and 1+/5−. What is Δ? Three decimals.', answer: 5.333, tolerance: 0.001 },
        {
          kind: 'rows',
          points: 2,
          question: 'Keep the test or collapse it into a leaf?',
          options: ['keep', 'collapse'],
          rows: [
            { label: 'leaves 5+/1− and 1+/5−', answer: 0 },
            { label: 'leaves 4+/2− and 2+/4−', answer: 1 },
          ],
        },
      ],
      explain: [
        'If the attribute were irrelevant, each leaf would hold the parent’s proportions: 3 positive and 3 negative. Each of the four cells is off by 2, so Δ = 4 · 2²/3 = **5.333**, above 3.841: the split is unlikely to be chance, keep it.',
        'For 4+/2− and 2+/4−, each cell is off by 1: Δ = 4 · 1/3 = 1.333, below 3.841, so the split is no better than chance and is collapsed.',
      ],
    },
    {
      id: 'post-pruning',
      title: 'Reduced-error and cost-complexity',
      skill: 'post',
      level: 'medium',
      parts: [
        {
          kind: 'mc',
          points: 2,
          question: 'In reduced-error pruning (E), when is a subtree replaced by a leaf?',
          options: [
            'when the leaf is no worse than the subtree on a validation set the tree was not grown on',
            'when the leaf is no worse on the training set',
            'when the subtree is deeper than N',
            'when the subtree holds fewer than K examples',
          ],
          answer: 0,
        },
        { kind: 'num', points: 3, question: 'Cost-complexity (C): a subtree with 3 leaves has training error rate 0.02; collapsed into one leaf, the error rate would be 0.05. What is its weakest-link value g(t)? Three decimals.', answer: 0.015, tolerance: 0.0001 },
      ],
      explain: [
        'On the training set the full tree always wins, so pruning needs data it has not seen. Ties are collapsed too: the simpler tree is preferred.',
        'g(t) = (R(t) − R(Tₜ)) / (|leaves| − 1) = (0.05 − 0.02) / 2 = **0.015**: the error added per leaf removed. Once α reaches 0.015, collapsing this subtree pays.',
      ],
    },
    {
      id: 'vote',
      title: 'Why ensembles work',
      skill: 'ensembles',
      level: 'medium',
      parts: [
        { kind: 'num', points: 2, question: 'Five independent classifiers are each right 75% of the time and take a majority vote. How often is the vote right? Four decimals.', answer: 0.8965, tolerance: 0.0001 },
        {
          kind: 'rows',
          points: 3,
          question: 'What does each method mainly reduce?',
          options: ['variance', 'bias'],
          rows: [
            { label: 'bagging', answer: 0 },
            { label: 'random forest', answer: 0 },
            { label: 'AdaBoost with stumps', answer: 1 },
          ],
        },
      ],
      explain: [
        'The vote is right when at least 3 of the 5 are: C(5,3)·0.75³·0.25² + C(5,4)·0.75⁴·0.25 + 0.75⁵ = 0.2637 + 0.3955 + 0.2373 = **0.8965**. Real members trained on the same data are not independent, so the real gain is smaller.',
        'Bagging and forests average many deep, overfitting trees: same bias, less variance. Boosting combines stumps that are each too simple, and makes a strong model out of them: less bias.',
      ],
    },
    {
      id: 'adaboost',
      title: 'One round of AdaBoost',
      skill: 'ensembles',
      level: 'hard',
      intro: ['A stump has weighted error 0.2.'],
      parts: [
        { kind: 'num', points: 2, question: 'By what factor are the weights of the examples it got **right** multiplied?', answer: 0.25, tolerance: 0.0001 },
        { kind: 'num', points: 2, question: 'After normalising, what share of the total weight do the examples it got **wrong** hold?', answer: 0.5, tolerance: 0.0001 },
        { kind: 'num', points: 2, question: 'What is its vote z = ½ ln((1 − error)/error)? Three decimals.', answer: 0.693, tolerance: 0.001 },
      ],
      explain: [
        'error / (1 − error) = 0.2 / 0.8 = **0.25**.',
        'The mistakes keep their 0.2; the correct examples shrink from 0.8 to 0.8 · 0.25 = 0.2. Normalised, the mistakes hold **0.5**: the next stump sees a weighting on which this one is exactly a coin flip, so it has to find something new.',
        'z = ½ ln(0.8/0.2) = ½ ln 4 = **0.693**. A stump with error 0.5 would get a vote of 0.',
      ],
    },
  ],
};
