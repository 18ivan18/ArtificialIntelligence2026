import type { Quiz } from '../../lib/quiz';

/* Self-check for topic 08. Every numeric answer is recomputed from the engine in src/lib/quiz.test.ts. */

export const topic08Quiz: Quiz = {
  id: 'topic08',
  title: 'Quiz: naive Bayes',
  lead: 'A self-check on topic 08: Bayes’ rule, MAP and ML, the naive assumption, PlayTennis by hand, zero counts and the m-estimate, logs, text classification, and categorical features with missing values for the homework. Each task explains its answer once you check.',
  skills: [
    { id: 'bayes', label: 'Bayes’ rule, MAP and ML', anchor: 'bayes-rule-and-the-map-hypothesis' },
    { id: 'naive', label: 'The naive assumption', anchor: 'the-naive-bayes-classifier' },
    { id: 'hand', label: 'Classifying by hand', anchor: 'playtennis-by-hand' },
    { id: 'smooth', label: 'Zero counts and the m-estimate', anchor: 'zero-counts-and-the-m-estimate' },
    { id: 'logs', label: 'Working in logs', anchor: 'working-in-logs' },
    { id: 'eval', label: 'Text classification', anchor: 'text-classification' },
    { id: 'homework', label: 'Categorical features and missing values', anchor: 'for-the-homework-categorical-features-and-missing-values' },
  ],
  tasks: [
    {
      id: 'base-rate',
      title: 'A good test for a rare disease',
      skill: 'bayes',
      level: 'easy',
      intro: [
        'One patient in a hundred has the disease. The test finds 90% of those who have it, and wrongly flags 5% of those who do not. A patient tests positive.',
      ],
      parts: [
        { kind: 'num', points: 3, question: 'What is Pr[disease | positive]? Three decimals.', answer: 0.154, tolerance: 0.002 },
        {
          kind: 'mc',
          points: 2,
          question: 'Why is it so low, when the test is right 90% of the time on the sick?',
          options: [
            'the healthy outnumber the sick 99 to 1, so their 5% of false alarms outnumber the real positives',
            'because 90% is not high enough for a medical test',
            'because Bayes’ rule only applies to independent events',
            'it is not low: Pr[disease | positive] is 0.9, which is Pr[positive | disease]',
          ],
          answer: 0,
        },
        {
          kind: 'rows',
          points: 2,
          question: 'Which hypothesis does each rule choose for this patient?',
          options: ['disease', 'no disease'],
          rows: [
            { label: '`h_MAP`, the maximum a posteriori hypothesis', answer: 1 },
            { label: '`h_ML`, the maximum likelihood hypothesis', answer: 0 },
          ],
        },
      ],
      explain: [
        'Count a thousand patients: 10 are sick and 9 of them test positive; 990 are healthy and about 49.5 of them test positive. Of the 58.5 positives, 9 are sick: 9 / 58.5 = **0.154**.',
        'Pr[positive | disease] = 0.9 and Pr[disease | positive] = 0.154 are different questions. Bayes’ rule turns one into the other, and the prior decides how far apart they are.',
        '`h_MAP` compares P(+ | h)·P(h): 0.9 · 0.01 = 0.009 against 0.05 · 0.99 = 0.0495, so **no disease**. `h_ML` drops the prior and compares P(+ | h) alone: 0.9 against 0.05, so **disease**. The lecture’s cancer test is the same story with 0.0078 against 0.0298.',
      ],
    },
    {
      id: 'independence',
      title: 'Toothache and catch',
      skill: 'bayes',
      level: 'easy',
      intro: ['The book’s dentist: `Toothache` and `Catch` (the probe catches in the tooth) both depend on `Cavity`.'],
      parts: [
        {
          kind: 'rows',
          points: 3,
          question: 'True or false?',
          options: ['true', 'false'],
          rows: [
            { label: 'Toothache and Catch are independent', answer: 1 },
            { label: 'Toothache and Catch are independent given Cavity', answer: 0 },
            { label: 'Pr[toothache ∧ catch | Cavity] = Pr[toothache | Cavity] · Pr[catch | Cavity]', answer: 0 },
          ],
        },
      ],
      explain: [
        'A toothache makes a cavity more likely, and a cavity makes the probe catch more likely, so the two are linked. Once you know whether there is a cavity, that link is gone: the cavity was the only thing connecting them. That is **conditional** independence, the assumption naive Bayes makes about every pair of features.',
      ],
    },
    {
      id: 'map-pieces',
      title: 'What the classifier needs',
      skill: 'naive',
      level: 'easy',
      intro: ['The MAP rule is `argmax_v P(a₁, …, aₙ | v)·P(v) / P(a₁, …, aₙ)`.'],
      parts: [
        {
          kind: 'rows',
          points: 3,
          question: 'For each quantity: does a naive Bayes classifier have to estimate it to make a prediction?',
          options: ['needed', 'not needed'],
          rows: [
            { label: 'the prior `P(v)`', answer: 0 },
            { label: 'the likelihoods `P(aᵢ | v)`', answer: 0 },
            { label: 'the evidence `P(a₁, …, aₙ)`', answer: 1 },
          ],
        },
        {
          kind: 'mc',
          points: 2,
          question: 'Why can `P(a₁, …, aₙ)` be left out?',
          options: [
            'it is the same for every class, and only the argmax matters',
            'it is always 1, because the example was observed',
            'it is too small to matter',
            'the naive assumption makes it cancel',
          ],
          answer: 0,
        },
      ],
      explain: [
        'Dividing every class’s score by the same positive number cannot change which is largest. The evidence is only needed to turn the scores into probabilities, and then it is simply their sum.',
      ],
    },
    {
      id: 'parameters',
      title: 'What the assumption buys',
      skill: 'naive',
      level: 'medium',
      intro: ['Ten binary features and two classes.'],
      parts: [
        { kind: 'num', points: 2, question: 'Modelled exactly, how many free numbers does `P(a₁, …, a₁₀ | v)` need for **one** class? (The probabilities of all possible examples must add to 1.)', answer: 1023 },
        { kind: 'num', points: 2, question: 'How many free parameters does naive Bayes need in total, prior included?', answer: 21 },
        {
          kind: 'mc',
          points: 2,
          question: 'Which statement about the naive assumption is right?',
          options: [
            'features are assumed independent of each other given the class, which is almost never true',
            'features are assumed independent of the class',
            'features are assumed independent of each other, regardless of the class',
            'it is true for text, because word order is discarded',
          ],
          answer: 0,
        },
      ],
      explain: [
        'There are 2¹⁰ = 1024 possible examples, so 1023 free probabilities per class. Naive Bayes needs one `P(aᵢ = 1 | v)` per attribute per class plus one prior: 2·10 + 1 = **21**.',
        'Conditional independence given the class. Discarding word order does not make words independent: “New” and “York” still occur together.',
      ],
    },
    {
      id: 'overconfident',
      title: 'What the false assumption costs',
      skill: 'naive',
      level: 'medium',
      parts: [
        {
          kind: 'mc',
          points: 3,
          question: 'Words are not independent given the class (“first quarter”). What does that do to naive Bayes?',
          options: [
            'the posterior is pushed towards 0 or 1, but the ranking of the classes is often still right',
            'the ranking of the classes is wrong, but the probabilities are fine',
            'both the probabilities and the ranking become random',
            'nothing, because smoothing corrects for it',
          ],
          answer: 0,
        },
      ],
      explain: [
        'Correlated words are the same evidence counted several times, so the model is **overconfident**. Classification only needs the argmax, which survives this. The book’s advice (§12.6.1): fine for spam filtering, not for deciding on an appendectomy.',
      ],
    },
    {
      id: 'by-hand',
      title: 'PlayTennis, by hand',
      skill: 'hand',
      level: 'medium',
      intro: [
        'The lecture’s fourteen days (9 yes, 5 no), no smoothing. Classify ⟨Outlook = Rain, Temperature = Hot, Humidity = High, Wind = Weak⟩.',
      ],
      parts: [
        { kind: 'num', points: 2, question: 'P(Rain | yes)? Three decimals.', answer: 0.333, tolerance: 0.001 },
        { kind: 'num', points: 3, question: 'P(yes)·P(Rain | yes)·P(Hot | yes)·P(High | yes)·P(Weak | yes)? Four decimals.', answer: 0.0106, tolerance: 0.0001 },
        { kind: 'num', points: 3, question: 'Normalised, what is P(no | this day)? Two decimals.', answer: 0.63, tolerance: 0.005 },
      ],
      explain: [
        'Three of the nine yes days are Rain: 3/9 = **0.333**.',
        'Yes: 9/14 · 3/9 · 2/9 · 3/9 · 6/9 = **0.0106**. No: 5/14 · 2/5 · 2/5 · 4/5 · 2/5 = 0.0183. So no, with 0.0183 / (0.0183 + 0.0106) = **0.63**.',
      ],
    },
    {
      id: 'zero',
      title: 'An overcast day',
      skill: 'smooth',
      level: 'medium',
      intro: ['PlayTennis again. Classify ⟨Overcast, Hot, High, Strong⟩; Hot, High and Strong are all more common on “no” days.'],
      parts: [
        {
          kind: 'mc',
          points: 3,
          question: 'Without smoothing (m = 0), what does naive Bayes answer?',
          options: [
            'yes, with probability 1: no “no” day was Overcast, so P(Overcast | no) = 0 and the whole product for no is 0',
            'no, because three of the four attributes favour it',
            'no decision: both products are 0',
            'yes, but only with probability 0.56',
          ],
          answer: 0,
        },
        { kind: 'num', points: 2, question: 'With Laplace smoothing (p = 1/K, m = K), what is P(Overcast | no)? Three decimals.', answer: 0.125, tolerance: 0.001 },
      ],
      explain: [
        'A single zero factor makes the product 0, whatever the other factors are. Here it vetoes “no”, so “yes” wins with probability exactly 1.',
        'Outlook has K = 3 values: (0 + 1) / (5 + 3) = 1/8 = **0.125**. With every factor smoothed the day comes out 0.564 yes, 0.436 no.',
      ],
    },
    {
      id: 'm-estimate',
      title: 'The m-estimate',
      skill: 'smooth',
      level: 'medium',
      intro: ['The lecture’s estimate is `(n_c + m·p) / (n + m)`.'],
      parts: [
        { kind: 'num', points: 3, question: 'PlayTennis: 3 of the 5 “no” days have Wind = Strong. With p = 1/2 and m = 4, what is P(Strong | no)? Three decimals.', answer: 0.556, tolerance: 0.001 },
        {
          kind: 'rows',
          points: 4,
          question: 'True or false?',
          options: ['true', 'false'],
          rows: [
            { label: 'm = 0 gives the plain fraction n_c / n', answer: 0 },
            { label: 'p = 1/K and m = K give Laplace (add-one) smoothing', answer: 0 },
            { label: 'the larger m, the closer every estimate is to p', answer: 0 },
            { label: 'm is best chosen by trying values on the test set', answer: 1 },
          ],
        },
      ],
      explain: [
        '(3 + 4 · 1/2) / (5 + 4) = 5/9 = **0.556**, between the fraction 3/5 = 0.6 and the prior p = 0.5.',
        'm is the number of virtual examples spread by p over the values: m = 0 adds none, m = K adds one per value, and a large m drowns the data in the prior. Like any hyperparameter it is chosen by cross-validation.',
      ],
    },
    {
      id: 'logs',
      title: 'Why logs',
      skill: 'logs',
      level: 'medium',
      parts: [
        {
          kind: 'mc',
          points: 2,
          question: 'A document of 400 words, each with probability 0.01 under a class. What does multiplying the 400 probabilities in 64-bit floating point give?',
          options: ['exactly 0', '10⁻⁸⁰⁰', 'an overflow to infinity', 'a negative number'],
          answer: 0,
        },
        {
          kind: 'seq',
          points: 4,
          question: 'You have the three log scores. In which order do you turn them into a posterior safely?',
          tokens: ['divide by their sum', 'exponentiate', 'subtract the largest score'],
          answer: ['subtract the largest score', 'exponentiate', 'divide by their sum'],
        },
      ],
      explain: [
        'The smallest positive double is about 4.9·10⁻³²⁴; 10⁻⁸⁰⁰ rounds to **0**, for every class. In logs the score is 400 · ln 0.01 = −1842, which is an ordinary number.',
        'Subtracting the largest score first makes the biggest term e⁰ = 1, so the sum cannot be 0. Without it, exp(−1842) is 0 for every class and the division is 0/0.',
      ],
    },
    {
      id: 'tweets',
      title: 'Text and the tweet results',
      skill: 'eval',
      level: 'medium',
      intro: [
        'The test set has 2,928 tweets: 1,835 negative, 620 neutral, 473 positive. Naive Bayes scores 0.758. Of the 620 neutral tweets it labels 354 negative, 220 neutral and 46 positive.',
      ],
      parts: [
        { kind: 'num', points: 2, question: 'In the lecture’s text model, how many probabilities `P(w | v)` are there for 2 classes and a vocabulary of 50,000 words, once word position is assumed not to matter?', answer: 100000 },
        { kind: 'num', points: 2, question: 'What accuracy does always answering “negative” get? Three decimals.', answer: 0.627, tolerance: 0.001 },
        { kind: 'num', points: 2, question: 'What is the recall on neutral tweets? Three decimals.', answer: 0.355, tolerance: 0.001 },
      ],
      explain: [
        'One per word per class: 2 · 50,000 = **100,000**, instead of 2 · 111 · 50,000 with one attribute per position.',
        '1835 / 2928 = **0.627**: the baseline the model must beat. Neutral recall is 220 / 620 = **0.355**; the model learned the majority class well and the minority classes poorly.',
      ],
    },
    {
      id: 'categorical',
      title: 'One vote, three values',
      skill: 'homework',
      level: 'medium',
      intro: [
        'In the training set there are 120 Democrats. On one bill, 80 of them voted yes, 30 no, and 10 have “?”.',
      ],
      parts: [
        { kind: 'num', points: 3, question: 'With “?” as a third value and α = 1, what is Pr[? | Democrat]? Four decimals.', answer: 0.0894, tolerance: 0.0001 },
        { kind: 'num', points: 3, question: 'Instead, every “?” is filled with the most common vote of all training members on that bill, which is yes. With α = 1, what is Pr[yes | Democrat] now? Four decimals.', answer: 0.7459, tolerance: 0.0001 },
      ],
      explain: [
        'Three values, so K = 3: (10 + 1) / (120 + 3·1) = 11/123 = **0.0894**.',
        'After filling, 90 Democrats voted yes and only two values remain, so K = 2: (90 + 1) / (120 + 2·1) = 91/122 = **0.7459**. Here the filling used every member’s votes, not only the Democrats’, so no label leaked into it.',
      ],
    },
    {
      id: 'missing',
      title: 'Holes in the data',
      skill: 'homework',
      level: 'medium',
      parts: [
        {
          kind: 'mc',
          points: 3,
          question: 'Which way of filling a missing value makes the measured accuracy dishonest?',
          options: [
            'the most common value of that feature among training examples of the same class',
            'the most common value of that feature among all training examples',
            'a separate “missing” category',
            'leaving the feature out of that example’s sum',
          ],
          answer: 0,
        },
        {
          kind: 'mc',
          points: 2,
          question: 'In a vote, “?” means the member abstained. Which treatment fits that best?',
          options: ['a third value, “abstained”', 'impute the most common vote', 'drop the voter from the data', 'impute the vote of their party'],
          answer: 0,
        },
      ],
      explain: [
        'Filling by class uses the label to build the features. At test time the label is what you are trying to predict, so it cannot be used, and the accuracy measured with it is not real.',
        'When missing is itself a choice, it is information: model it as a value. Imputing assumes a value existed and was merely not recorded.',
      ],
    },
  ],
};
