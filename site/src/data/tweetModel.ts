/* The notebook's tweet model, rebuilt in the browser from the per-class term counts that
   scripts/nb_reference.py exported (CountVectorizer with English stop words, fitted on the 11,712
   training tweets). Refitting for another alpha is one pass over 12,931 × 3 numbers. */

import raw from './tweets.json';
import { multinomialFromTotals, tokenize, type Multinomial, type Vec } from '../lib/nb';

export const CLASSES = raw.classes as string[];
export const K = CLASSES.length;
export const STOP_WORDS: ReadonlySet<string> = new Set(raw.stopWords);
export const VOCABULARY = raw.vocabulary.split(' ');
export const TERM_INDEX = new Map(VOCABULARY.map((w, i) => [w, i]));
export const CLASS_DOCS = raw.classDocs as number[];
/** The 2,928 test tweets and their true class. */
export const TEST = raw.test as [string, number][];

/** TOTALS[c][t]: occurrences of term t in the training tweets of class c. */
export const TOTALS: Vec[] = Array.from({ length: K }, (_, c) => VOCABULARY.map((_, t) => raw.counts[t * K + c]));

const cache = new Map<number, Multinomial>();
export function tweetModel(alpha = 1): Multinomial {
  if (!cache.has(alpha)) cache.set(alpha, multinomialFromTotals(TOTALS, CLASS_DOCS, alpha));
  return cache.get(alpha)!;
}

export interface Token {
  word: string;
  /** Column in the vocabulary, or undefined for a word the training tweets never contained. */
  index?: number;
}

export const tokens = (text: string): Token[] => tokenize(text, STOP_WORDS).map((word) => ({ word, index: TERM_INDEX.get(word) }));

/** Joint log likelihood of a tweet. Unknown words are skipped, exactly as CountVectorizer drops them. */
export function scoreTweet(m: Multinomial, toks: Token[]): Vec {
  return m.logPrior.map((p, c) => toks.reduce((s, t) => (t.index === undefined ? s : s + m.logLik[c][t.index]), p));
}

/** Every test tweet, tokenised once. */
let testTokens: Token[][] | undefined;
export const TEST_TOKENS = () => (testTokens ??= TEST.map(([text]) => tokens(text)));

/** The model's prediction (alpha = 1) for a tokenised tweet. */
export const argmaxTweet = (toks: Token[]) => {
  const s = scoreTweet(tweetModel(1), toks);
  return s.indexOf(Math.max(...s));
};
