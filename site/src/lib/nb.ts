/* Naive Bayes as in the notebook, categorical (PlayTennis) and multinomial (text), as plain functions with no DOM. A fitted model
   is its log prior and a table of per-feature numbers; scoring a document returns the joint log
   likelihood log Pr[c] + Σ log Pr[feature | c] for every class, exactly what scikit-learn's
   _joint_log_likelihood returns. Checked against scikit-learn in nb.test.ts. */

export type Vec = number[];

// ---------- multinomial: a document is a vector of counts ----------

export interface Multinomial {
  logPrior: Vec;
  /** logLik[c][t] = log Pr[term t | class c], smoothed. */
  logLik: Vec[];
}

/** From the per-class term totals T[c][t] (occurrences of t across class c) and documents per class. */
export function multinomialFromTotals(totals: Vec[], docsPerClass: Vec, alpha: number): Multinomial {
  const n = docsPerClass.reduce((a, b) => a + b, 0);
  return {
    logPrior: docsPerClass.map((m) => Math.log(m / n)),
    logLik: totals.map((row) => {
      const denom = row.reduce((a, b) => a + b, 0) + alpha * row.length;
      return row.map((t) => Math.log((t + alpha) / denom));
    }),
  };
}

// ---------- categorical: each attribute takes one of K values (PlayTennis, votes) ----------

export interface Categorical {
  logPrior: Vec;
  /** count[c][i][v]: training examples of class c with attribute i = value v. */
  count: number[][][];
  classDocs: number[];
  /** logLik[c][i][v] = log Pr[attribute i = v | class c], smoothed. */
  logLik: Vec[][];
}

/** The m-estimate (n_c + m·p) / (n + m) with p = 1/K for every attribute. m = 0 is the raw fraction,
    m = K is Laplace (add-one) smoothing, which is scikit-learn's CategoricalNB with alpha = m / K. */
export function fitCategorical(X: number[][], y: number[], k: number, nValues: number[], m: (K: number) => number): Categorical {
  const count = Array.from({ length: k }, () => nValues.map((K) => Array(K).fill(0)));
  const classDocs = Array(k).fill(0);
  X.forEach((row, r) => {
    classDocs[y[r]]++;
    row.forEach((v, i) => v >= 0 && count[y[r]][i][v]++);
  });
  return {
    logPrior: classDocs.map((n) => Math.log(n / y.length)),
    count,
    classDocs,
    logLik: count.map((perAttr, c) =>
      perAttr.map((row, i) => {
        const K = nValues[i], mm = m(K);
        return row.map((nc) => Math.log((nc + mm / K) / (classDocs[c] + mm)));
      }),
    ),
  };
}

/** log Pr[c] + Σᵢ log Pr[aᵢ | c]. A missing value (negative index) is left out of the sum. */
export function categoricalScore(model: Categorical, x: number[]): Vec {
  return model.logPrior.map((p, c) => x.reduce((s, v, i) => (v < 0 ? s : s + model.logLik[c][i][v]), p));
}

// ---------- shared ----------

/** Normalise joint log likelihoods into a posterior, subtracting the largest first so nothing underflows. */
export function posterior(jll: Vec): Vec {
  const top = Math.max(...jll);
  if (top === -Infinity) return jll.map(() => NaN); // every class impossible
  const e = jll.map((s) => Math.exp(s - top));
  const z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / z);
}

export const argmax = (v: Vec) => v.reduce((best, x, i) => (x > v[best] ? i : best), 0);

/** scikit-learn's CountVectorizer analyzer: lowercase, runs of two or more word characters, minus stop words. */
const TOKEN = /[\p{L}\p{N}_]{2,}/gu;
export function tokenize(text: string, stopWords: ReadonlySet<string>): string[] {
  return (text.toLowerCase().match(TOKEN) ?? []).filter((w) => !stopWords.has(w));
}
