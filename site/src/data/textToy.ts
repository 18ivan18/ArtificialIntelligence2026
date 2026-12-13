/* A five-document corpus in the lecture's setting (interesting or uninteresting articles), small
   enough that every step of LEARN_NAIVE_BAYES_TEXT can be shown and counted by hand. */

import { multinomialFromTotals, type Multinomial } from '../lib/nb';

export const TEXT_CLASSES = ['interesting', 'uninteresting'] as const;
export const DOCS: [string, number][] = [
  ['learning from data', 0],
  ['machine learning from examples', 0],
  ['learning to classify text', 0],
  ['the weather today', 1],
  ['the match today was boring', 1],
];

export const words = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];

/** Every distinct word of the examples, in order of first appearance. */
export const VOCABULARY = [...new Set(DOCS.flatMap(([d]) => words(d)))];
/** Text_j: the documents of each class, concatenated. */
export const TEXT_J = TEXT_CLASSES.map((_, c) => DOCS.filter(([, y]) => y === c).flatMap(([d]) => words(d)));
/** n_k[c][k]: occurrences of vocabulary word k in Text_c. */
export const N_K = TEXT_J.map((t) => VOCABULARY.map((w) => t.filter((x) => x === w).length));
export const DOCS_PER_CLASS = TEXT_CLASSES.map((_, c) => DOCS.filter(([, y]) => y === c).length);

/** P(w_k | v_j) = (n_k + 1) / (n + |Vocabulary|), P(v_j) = |docs_j| / |Examples|. */
export const TEXT_MODEL: Multinomial = multinomialFromTotals(N_K, DOCS_PER_CLASS, 1);
