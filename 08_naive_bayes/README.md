# Naive Bayes

Every classifier so far has drawn a boundary. Naive Bayes estimates, from counts, how likely each
class is to produce what we see, and picks the most probable class.

## Basic Concepts

- Probability space; conditional probability and independence; basic properties
- Bayes' rule; prior and posterior
- The MAP and ML hypotheses
- Conditional independence
- The naive Bayes classifier; learning by counting
- Estimating parameters by maximum likelihood
- Zero counts and the m-estimate; Laplace smoothing
- Numeric attributes: Gaussian naive Bayes
- Working in logs
- Text classification with a bag of words
- Categorical attributes and missing values

## Probability, briefly

**Formal definition.** A **probability space** is a triple `(Ω, 𝓕, P)`:

- `Ω`, the **sample space**: the set of all elementary outcomes.
- `𝓕`, a **σ-algebra**: a set of subsets of `Ω` that contains `Ω` and is closed under complement
  and countable unions. Its elements are the **events**, written `A`, `B`, `C`.
- `P : 𝓕 → [0, 1]`, a **probability distribution**: `P(Ω) = 1`, and for disjoint events
  (`A ∩ B = ∅`) `P(A ∪ B) = P(A) + P(B)`.

When `Ω` is finite or countable and every single outcome is an event (`𝓕 = 2^Ω`), the distribution
is **discrete**. Everything in this topic, apart from the Gaussian aside, is discrete.

**Example.** A fair die: `Ω = {1, 2, 3, 4, 5, 6}`, `𝓕 = 2^Ω`, `P(A) = |A| / 6`. The event "less
than 5" is `A = {1, 2, 3, 4}`, so `P(A) = 4/6 = 2/3`.

**Conditional probability and independence.** The probability of `A` given that `B` happened is

    P(A | B) = P(A ∩ B) / P(B)        for P(B) ≠ 0,        and so        P(A ∩ B) = P(B)·P(A | B)

`A` and `B` are **independent** when `P(A ∩ B) = P(A)·P(B)`; then `P(A | B) = P(A)`: knowing
that `B` happened tells you nothing about `A`.

**Basic properties.**

    P(A ∪ B) = P(A) + P(B) − P(A ∩ B)                                addition rule
    P(A₁ ∪ … ∪ Aₙ) ≤ P(A₁) + … + P(Aₙ)                               union bound
    P(A | B) = P(B | A)·P(A) / P(B)                                  Bayes' formula
    P(A₁ ∩ … ∩ Aₙ) = P(A₁)·P(A₂ | A₁)·P(A₃ | A₁ ∩ A₂) ⋯ P(Aₙ | A₁ ∩ … ∩ Aₙ₋₁)   chain rule
    P(B) = Σᵢ P(B | Aᵢ)·P(Aᵢ)    if A₁, …, Aₙ split Ω into disjoint parts   total probability

Bayes' formula is the definition of conditional probability used twice: `P(A ∩ B)` written once as
`P(B)·P(A | B)` and once as `P(A)·P(B | A)`.

## Bayes' rule and the MAP hypothesis

    P(h | D) = P(D | h)·P(h) / P(D)

`P(h)` is the **prior** probability of hypothesis `h`, before any data. `P(D | h)` is how likely the
data is if `h` is true. `P(h | D)` is the **posterior**. `P(D)` is the same for every hypothesis, so
to choose one it can be dropped:

    h_MAP = argmax_h P(D | h)·P(h)        maximum a posteriori
    h_ML  = argmax_h P(D | h)             maximum likelihood: every hypothesis equally likely a priori

**The cancer test**. 0.8% of people have a certain cancer. The test is positive for 98%
of those who have it, and negative for 97% of those who do not. A patient tests positive:

    P(+ | cancer)·P(cancer)   = 0.98 · 0.008 = 0.0078
    P(+ | ¬cancer)·P(¬cancer) = 0.03 · 0.992 = 0.0298

So `h_MAP = ¬cancer`, while `h_ML = cancer` (0.98 > 0.03). The dropped `P(D)` is the total
probability theorem over the two hypotheses, `P(+) = 0.0078 + 0.0298 = 0.0376`, so normalising is
dividing by that sum: `P(cancer | +) = 0.0078 / 0.0376 = 0.21`. The answer depends on the prior as
much as on the test, and no hypothesis is accepted or rejected outright: each only becomes more or
less probable.

## Conditional independence

`X` is conditionally independent of `Y` given `Z` when

    P(X | Y, Z) = P(X | Z)        or equivalently        P(X, Y | Z) = P(X | Z)·P(Y | Z)

It is the definition of independence from above, applied inside each value of `Z`. Neither kind
implies the other: two effects of one cause are dependent, yet independent once the cause is known.

## The naive Bayes classifier

An example is described by attribute values `⟨a₁, …, aₙ⟩`, and we want its most probable class
`v_j` from a finite set `V`:

    v_MAP = argmax_{v_j ∈ V} P(a₁, …, aₙ | v_j)·P(v_j)

`P(v_j)` is easy to estimate: the share of training examples in class `v_j`. `P(a₁, …, aₙ | v_j)`
is not: it needs a probability for every combination of values in every class, and each combination
would have to be seen many times. The chain rule shows where the difficulty is:

    P(a₁, …, aₙ | v_j) = P(a₁ | v_j)·P(a₂ | a₁, v_j)·P(a₃ | a₁, a₂, v_j) ⋯ P(aₙ | a₁, …, aₙ₋₁, v_j)

Every factor depends on all the attributes before it. So assume the attributes are **conditionally
independent given the class**: each factor forgets the other attributes, `P(aᵢ | a₁, …, aᵢ₋₁, v_j)
= P(aᵢ | v_j)`, and

    v_NB = argmax_{v_j ∈ V} P(v_j) · ∏ᵢ P(aᵢ | v_j)

Now the number of terms `P(aᵢ | v_j)` is the number of attribute values times the number of
classes, and **learning is counting**: no search through a hypothesis space, only frequencies in
the training data. When the assumption holds, `v_NB` is the MAP classification.

**It rarely holds.** Then the probabilities come out too close to 0 or 1, since correlated
attributes are the same evidence counted twice, but the ranking of the classes is often still right
(AIMA §12.6.1). Trust naive Bayes for a decision, not for a number.

## PlayTennis

The lecture's fourteen days:

| Day | Outlook  | Temperature | Humidity | Wind   | PlayTennis |
| --- | -------- | ----------- | -------- | ------ | ---------- |
| D1  | Sunny    | Hot         | High     | Weak   | no         |
| D2  | Sunny    | Hot         | High     | Strong | no         |
| D3  | Overcast | Hot         | High     | Weak   | yes        |
| D4  | Rain     | Mild        | High     | Weak   | yes        |
| D5  | Rain     | Cool        | Normal   | Weak   | yes        |
| D6  | Rain     | Cool        | Normal   | Strong | no         |
| D7  | Overcast | Cool        | Normal   | Strong | yes        |
| D8  | Sunny    | Mild        | High     | Weak   | no         |
| D9  | Sunny    | Cool        | Normal   | Weak   | yes        |
| D10 | Rain     | Mild        | Normal   | Weak   | yes        |
| D11 | Sunny    | Mild        | Normal   | Strong | yes        |
| D12 | Overcast | Mild        | High     | Strong | yes        |
| D13 | Overcast | Hot         | Normal   | Weak   | yes        |
| D14 | Rain     | Mild        | High     | Strong | no         |

Classify ⟨Sunny, Cool, High, Strong⟩. Ten numbers are needed, two priors and four likelihoods per
class:

    yes:  P(yes)·P(Sunny|yes)·P(Cool|yes)·P(High|yes)·P(Strong|yes) = 9/14 · 2/9 · 3/9 · 3/9 · 3/9 = 0.0053
    no:   P(no)·P(Sunny|no)·P(Cool|no)·P(High|no)·P(Strong|no)      = 5/14 · 3/5 · 1/5 · 4/5 · 3/5 = 0.0206

So `v_NB = no`, and normalised `P(no | day) = 0.0206 / (0.0206 + 0.0053) = 0.795`. The full joint
would need `3·3·2·2 = 36` combinations per class, from fourteen days; naive Bayes needs
`3 + 3 + 2 + 2 = 10`.

## Estimating the parameters: maximum likelihood

Why are fractions like `2/9` the right numbers to use? They are what the **maximum likelihood
principle** gives.

**The principle.** Let `X₁, …, X_m` be **independent and identically distributed** (i.i.d.)
observations, all with a distribution `P(X = x | θ)` that depends on an unknown parameter `θ`, and
let `x₁, …, x_m` be the values we observed. The **likelihood** of `θ` is the probability of exactly
those observations:

    L(θ) = P(X₁ = x₁, …, X_m = x_m | θ) = ∏ᵢ P(Xᵢ = xᵢ | θ)        (independence)

and the estimate is the `θ` that makes them most likely: `θ̂ = argmax_θ L(θ)`. It is the same idea as
`h_ML`, with the parameter in the role of the hypothesis. Since `log` is increasing, it is usually
easier to maximise `log L(θ)`, a sum instead of a product.

**A yes/no probability.** `n` coin tosses, repeated `m` times, with `xᵢ` heads in round `i`: the
binomial distribution `P(X = x | p) = C(n, x)·pˣ·(1 − p)ⁿ⁻ˣ`. Then

    log L(p) = Σᵢ ( log C(n, xᵢ) + xᵢ·log p + (n − xᵢ)·log(1 − p) )

    d log L / dp = Σᵢ xᵢ / p − Σᵢ (n − xᵢ) / (1 − p) = 0
    ⟹ (1 − p)·Σᵢ xᵢ = p·(nm − Σᵢ xᵢ)
    ⟹ p̂ = Σᵢ xᵢ / (nm)

the number of heads over the number of tosses. With `n = 1` this is the **Bernoulli** distribution,
and `p̂` is the fraction of successes.

**One of several values.** For a die with `l` sides (the **multinomial** distribution, of which the
binomial is the case `l = 2`), maximising `log L` under the constraint `p₁ + … + p_l = 1` gives the
same kind of answer: `p̂ᵢ` is the number of times side `i` came up over the number of throws. (The
constraint is needed: without it `log L` grows without bound as the `pᵢ` grow.)

**Applied to naive Bayes.** Every parameter of the classifier is one of these, estimated from the
training examples of one class:

    P(v_j)           ≈ N_j / N                     share of examples in class v_j
    P(aᵢ = x | v_j)  ≈ N_{j,x} / N_j               share of class v_j with aᵢ = x      (categorical)
    P(w_k | v_j)     ≈ n_k / n                     share of the class's word positions holding w_k   (text)

So "learning is counting" is exactly maximum likelihood estimation, and the PlayTennis fractions
above are its estimates. For a numeric attribute the same principle gives the class's sample mean
and variance.

## Zero counts and the m-estimate

Classify ⟨Overcast, Hot, High, Strong⟩. Hot, High and Strong all favour no, but none of the five
"no" days was Overcast: `P(Overcast | no) = 0/5`, the product for no is 0, and yes wins with
probability 1. **One zero cancels all the other evidence.**

The maximum likelihood estimate `n_c / n` is a poor one when `n_c` is small. With five "no" days, a true
probability of 0.08 most likely shows up as 0, and one occurrence already gives 0.2. The
**m-estimate**:

    P(aᵢ | v_j) = (n_c + m·p) / (n + m)

- `p` is a prior estimate of the probability. With `K` possible values and nothing else to go on,
  `p = 1/K`.
- `m`, the **equivalent sample size**, is how much the prior weighs: as if `m` virtual examples,
  distributed by `p`, were added to the `n` real ones. `m = 0` is the plain fraction.
- With `p = 1/K` and `m = K` it is `(n_c + 1) / (n + K)`: **Laplace (add-one) smoothing**, which
  scikit-learn calls `alpha = 1`. Laplace's own example: the sun has risen on all `N` recorded
  days, and the estimate that it fails tomorrow is `1/(N + 2)`, not 0.

With Laplace, `P(Overcast | no) = 1/8` and the Overcast day becomes 0.564 yes, 0.436 no. `m` is a
hyperparameter, chosen by cross-validation and never on the test set.

## What if the feature is a number?

PlayTennis only has categories, but a real weather record would give the temperature as 23.4°, and
counting how often it was exactly 23.4° makes no sense. **Gaussian naive Bayes** assumes instead
that within each class every numeric attribute follows a normal distribution. Learning computes the
mean `μ` and standard deviation `σ` of the attribute over the examples of the class (their maximum
likelihood estimates), and the factor
`P(aᵢ | v_j)` becomes the height of that bell curve at the observed value:

    P(aᵢ | v_j) = 1/(σ√(2π)) · e^(−(aᵢ − μ)² / (2σ²))

A value near the class's mean gives a large factor, one far from it a small one. Everything else
stays the same (the prior, the product, the logs), so numeric and categorical attributes can be
mixed in one product.

## Working in logs

With four attributes the product is 0.0053. With a few hundred, a product of numbers far below 1
underflows to exactly 0 in floating point, for every class. Take logarithms; the argmax does not
change because `log` is increasing:

    v_NB = argmax_{v_j} ( log P(v_j) + Σᵢ log P(aᵢ | v_j) )

To turn log scores back into probabilities, subtract the largest before exponentiating, then divide
by the sum.

## Text classification

Example: learn which documents are interesting, from 700 uninteresting and 300
interesting ones.

- **Attributes.** One attribute per word position, its value the word at that position: a paragraph
  of 111 words has 111 attributes.
- **Probabilities.** With 2 classes, 111 positions and 50,000 English words that is about 10⁷
  probabilities. So assume as well that the position does not matter, `P(aᵢ = w_k | v_j)` the same
  for every `i`: `2 · 50,000` probabilities `P(w_k | v_j)`, and a document becomes a **bag of
  words**.
- **Smoothing.** The m-estimate with `p = 1/|Vocabulary|` and `m = |Vocabulary|`, which is add-one
  again.

```text
LEARN_NAIVE_BAYES_TEXT(Examples, V)
  Vocabulary ← every distinct word in Examples
  for each class v_j in V:
      docs_j  ← the examples of class v_j
      P(v_j)  ← |docs_j| / |Examples|
      Text_j  ← all of docs_j, concatenated
      n       ← number of word positions in Text_j
      for each word w_k in Vocabulary:
          n_k        ← occurrences of w_k in Text_j
          P(w_k|v_j) ← (n_k + 1) / (n + |Vocabulary|)

CLASSIFY_NAIVE_BAYES_TEXT(Doc)
  positions ← the positions in Doc whose word is in Vocabulary
  return argmax over v_j of  log P(v_j) + Σ_{i in positions} log P(a_i | v_j)
```

Both assumptions are false ("learning" is likelier after "machine"), and it works anyway. Joachims
(1996) sorted 20,000 Usenet articles into their 20 newsgroups with 89% accuracy, after removing the
100 most frequent words and those seen fewer than 3 times.

On the notebook's airline tweets (three classes, 0.627 majority baseline) the same classifier scores
**0.758**, with recall 0.952 on negative tweets and only 0.355 on neutral ones.

## Missing values

The homework classifies members of Congress from 16 votes, each yes, no or "?": PlayTennis with 16
attributes. A "?" can be handled in several ways, and the right one depends on **why** the value is
missing:

- **A value of its own.** An abstention is a choice, not a gap in the record, so "?" can be a third
  value (`K = 3`).
- **Impute.** Fill it in, for example with the most common vote on that bill. This assumes a real
  value existed and was not recorded.
- **Skip it.** Leave that attribute's factor out of the product for that example.

One trap: fill from the training set only, and never from the labels. Filling a vote with the most
common vote _among members of the same party_ uses the answer to build the question, and the
accuracy that results is not real.

## What this week gives you

|            | Naive Bayes                                                       |
| ---------- | ----------------------------------------------------------------- |
| Decision   | `argmax_v P(v)·∏ᵢ P(aᵢ \| v)`                                     |
| Training   | counting, no search                                               |
| Needs      | the m-estimate (or Laplace), and logs                             |
| Assumption | attributes conditionally independent given the class, rarely true |
| Good at    | ranking, baselines, text, very fast training                      |
| Bad at     | reporting probabilities you can act on                            |

- **The prior matters.** A 98% test for a rare disease leaves the MAP hypothesis at ¬cancer.
- **A wrong model can be a useful one.** Words are not independent, and naive Bayes is still the
  first thing to try on text.
- **One zero cancels all the evidence**, so smoothing is part of the algorithm, and so are logs.
