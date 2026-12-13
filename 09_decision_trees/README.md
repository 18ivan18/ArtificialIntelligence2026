# Decision Trees and Ensembles

Every model so far has been a formula. Logistic regression gave a weight vector, naive Bayes a
table of probabilities, kNN not even that. If a doctor asked _why_ the model said malignant, the
honest answer was a dot product.

A decision tree answers that question in words. It is a sequence of yes-or-no tests, and the path
an example takes through it **is** the explanation. That alone would make it worth a week. What
makes it worth more is that a tree is also the standard raw material for ensembles — bag a few
hundred of them and you get one of the best general-purpose classifiers there is, at the cost of the
interpretability you started with.

## Basic Concepts

- The tree representation and how prediction works
- Entropy, information gain and the Gini index
- Greedy recursive tree construction
- Continuous and multivalued attributes
- Overfitting, pruning and early stopping
- Regression trees
- Ensembles: bagging, random forests, boosting

## The representation

A decision tree is a tree in which:

- each **internal node** tests one attribute of the example,
- each **branch** leaving that node corresponds to one outcome of the test,
- each **leaf** carries an answer — a class for classification, a number for regression.

Prediction starts at the root, applies the test, follows the matching branch, and repeats until it
reaches a leaf. The cost is the depth of the tree, not its size, so prediction is `O(depth)` and
typically very fast.

The representation is more expressive than it looks. Any Boolean function of `n` attributes can be
written as a decision tree — in the worst case by giving every one of the `2ⁿ` rows of its truth
table its own leaf. That is also the warning: a tree large enough to memorise the training set
always exists, and the learning algorithm will happily find it.

## Learning a tree

There are far too many trees to search — the number of distinct trees over `n` boolean attributes
grows doubly exponentially — so the algorithm is greedy. Pick the single best attribute now, split
on it, and recurse on each part without ever reconsidering:

    LearnDecisionTree(examples, attributes, parent_examples)
      if examples is empty            -> return PluralityValue(parent_examples)
      if all examples have same class -> return that class
      if attributes is empty          -> return PluralityValue(examples)
      A <- the attribute with the highest importance
      tree <- a new node testing A
      for each value v of A:
          exs <- {e in examples : e.A = v}
          subtree <- LearnDecisionTree(exs, attributes - A, examples)
          add a branch to tree with label (A = v) and subtree
      return tree

The three base cases are each doing something specific. **No examples left** means this combination
of attribute values never occurred, so fall back on the majority at the parent. **All one class**
means we are done — no test can improve on a pure set. **No attributes left** means the data is
contradictory (identical descriptions, different labels), so take the majority and accept the error.

Everything now rests on how "importance" is measured.

## Choosing the split

### Entropy

Entropy measures uncertainty. For a random variable `V` with outcomes `vₖ`:

    H(V) = -Σₖ P(vₖ) log₂ P(vₖ)

Measured in bits. A coin that always lands heads has entropy 0; a fair coin has exactly 1 bit; a
fair four-sided die has 2 bits; a coin that comes up heads 99% of the time has about 0.08 bits —
low, because there is little left to learn.

It is convenient to name the two-class case. Writing `B(q)` for the entropy of a Boolean variable
true with probability `q`:

    B(q) = -(q log₂ q + (1-q) log₂(1-q))

so a training set of `p` positive and `n` negative examples has entropy `B(p/(p+n))`.

### Information gain

Splitting on attribute `A` with `d` values cuts the set into `E₁ ... E_d`. The entropy left
afterwards is the weighted average over the branches, each weighted by how likely an example is to
fall down it:

    Remainder(A) = Σₖ (pₖ+nₖ)/(p+n) · B(pₖ/(pₖ+nₖ))

and the **information gain** is what the test bought you:

    Gain(A) = B(p/(p+n)) - Remainder(A)

Choose the attribute with the highest gain. Worked on the fourteen-example weather set in the
notebook, where nine days are playable and five are not:

| attribute   | gain (bits) |
| ----------- | ----------: |
| outlook     |  **0.2467** |
| humidity    |      0.1518 |
| wind        |      0.0481 |
| temperature |      0.0292 |

The starting entropy is `B(9/14) = 0.9403` bits. `outlook` wins and becomes the root; `temperature`
buys almost nothing. Note that an irrelevant attribute scores a gain near zero automatically, which
is why trees tolerate junk features without being told to ignore them.

### Gini impurity

The common alternative, and the default in most libraries:

    Gini(D) = Σᵢ pᵢ(1 - pᵢ) = 1 - Σᵢ pᵢ²

It is the probability that two examples drawn at random from the set have different labels. Like
entropy it is 0 for a pure set and maximal for a uniform one, and the two almost always choose the
same split. Gini is slightly cheaper — no logarithm — and entropy is slightly more willing to
isolate a small pure group. Picking between them is not where the wins are.

## Complications worth knowing

**Continuous attributes.** An attribute like `height` may take a different value in every example,
so splitting on equality is useless. Instead use a **split point test**, `A ≤ t`, and search for
the threshold `t` with the best gain. Sort the examples by that attribute and sweep, keeping
running counts on each side; only the points between two different labels are worth testing. This
sweep is the most expensive part of real tree learning, and the reason a tree on continuous data
costs `O(n · N log N)`.

**Multivalued attributes.** Information gain is biased toward attributes with many values. An
attribute like a customer ID splits the set into one example per branch, achieving zero remaining
entropy and therefore maximal gain — while being worthless, since a new example has an ID that
never appeared. Two fixes: the **gain ratio**, which divides the gain by the entropy of the split
itself and so penalises fragmentation, or restricting to equality tests of the form `A = vₖ` with
everything else in an "other" branch.

**Regression trees.** For a numerical target, replace entropy with the variance of the target
values, and a leaf returns the mean of the examples that reach it — or, in the fuller version, a
linear function of some attributes fitted on those examples. Everything else is unchanged; the name
**CART** covers both classification and regression.

## Overfitting and pruning

A tree grown until every leaf is pure fits the training data perfectly, and the notebook shows
exactly what that is worth. On the breast-cancer data:

| max depth | leaves |      train | cross-validated |   test |
| --------: | -----: | ---------: | --------------: | -----: |
|         1 |      2 |     0.9209 |          0.8790 | 0.9123 |
|         4 |     11 |     0.9912 |      **0.9295** | 0.9474 |
|         8 |     17 | **1.0000** |          0.9209 | 0.9298 |
|      none |     17 | **1.0000** |          0.9209 | 0.9298 |

Training accuracy climbs to a perfect 1.0000 and cross-validated accuracy peaks at depth 4 and then
_falls_. The gap between the two columns is the overfitting, and a tree is unusually good at
generating it, because it can always keep splitting until each leaf holds a single example.

There are two families of defence, and the homework asks for at least one from each.

### Pre-pruning (early stopping)

Stop the recursion early by adding base cases to the tree builder. Each is a constant you choose up
front:

- **Maximum depth.** Do not split below depth `N`. The bluntest instrument, and the easiest to tune.
- **Minimum examples.** Do not split a node holding fewer than `K` examples, or do not create a
  child that would hold fewer than `K`. This is what stops the tree carving out leaves for single
  rows.
- **Minimum information gain.** Do not split when the best gain is below `G`. Attributes that only
  look useful because of noise are rejected before they enter the tree.
- **Maximum number of leaves.** A budget on the whole tree rather than a local rule, so it needs a
  best-first expansion order rather than plain recursion.

Pre-pruning is cheap, because the nodes it rejects are never built at all. Its weakness is that the
decision is made with no knowledge of what lies below.

**Why not stop early and be done with it?** Because of cases like XOR. With two binary attributes
and balanced data, _neither_ attribute has any gain on its own — yet splitting on either one
produces children where the other attribute is perfectly informative. A gain threshold never gets
to see that; grow-then-prune does. The pair of attributes carries information that neither carries
alone, and only the greedy algorithm's willingness to take a useless-looking step first can find it.

### Post-pruning

Grow the full tree, then cut back from the leaves upwards, replacing a subtree with a leaf labelled
by its majority class whenever the subtree does not pay for itself. Because the tree already exists,
every decision is made knowing what is underneath.

**Reduced-error pruning.** Hold out a validation set that the tree was not grown on. Walk the tree
bottom-up; at each internal node, compare validation accuracy with the subtree against validation
accuracy with the subtree replaced by a leaf. Collapse it when accuracy does not get worse, and
repeat the whole pass until nothing changes. Simple, and directly optimises the thing you care
about — at the cost of spending data on validation that could have been used for growing.

**χ² pruning.** Look at a test whose descendants are all leaves and ask whether it is doing real
work. If the attribute were irrelevant, each branch would show roughly the same class proportions as
the parent, so the deviation from that is measurable:

    Δ = Σₖ (pₖ - p̂ₖ)²/p̂ₖ + (nₖ - n̂ₖ)²/n̂ₖ        with  p̂ₖ = p·(pₖ+nₖ)/(p+n)

Under the hypothesis that the attribute is irrelevant, `Δ` follows a χ² distribution with `d-1`
degrees of freedom, where `d` is the number of branches. A standard significance test at, say,
`α = 0.05` decides whether to keep the node or collapse it. Needs no validation set, because the
test is about statistical significance rather than measured accuracy.

**Cost-complexity pruning.** Charge a penalty per leaf and minimise the total:

    R_α(T) = R(T) + α · |leaves(T)|

where `R(T)` is the training error rate. At `α = 0` the full tree wins, since it has the lowest
training error. As `α` grows each leaf becomes more expensive, so the subtrees that buy the least
accuracy per leaf are collapsed first. Raising `α` from zero produces a finite nested sequence of
trees, from the full tree down to the root, and `α` itself is chosen by cross-validation. This is
what `ccp_alpha` does in the library implementation.

Measured: pruning the breast-cancer tree from 17 leaves to 9 raised cross-validated accuracy from
0.9209 to 0.9253 and test accuracy from 0.9298 to 0.9386 — a smaller tree that is also a better one.

### Which to reach for

| | needs a validation set | sees what is below | cost |
| --- | --- | --- | --- |
| max depth / min examples / min gain | no | no | free |
| reduced-error | yes | yes | one pass per improvement |
| χ² | no | yes | one bottom-up pass |
| cost-complexity | for choosing `α` | yes | one pass per `α` in the sequence |

The two families compose: pre-pruning keeps the tree small enough to build quickly, post-pruning
then removes what survived but does not earn its place.

## Strengths and weaknesses

**For:**

- Readable. The path to a leaf is the explanation, in the domain's own vocabulary.
- No preprocessing. Scaling is irrelevant — a test is `A ≤ t`, and the threshold moves with the
  units. Compare kNN, which was destroyed by unscaled features.
- Mixed data types, discrete and continuous, in the same model.
- Multi-class without any extra machinery.
- Irrelevant attributes are ignored for free, since their gain is near zero.
- Fast prediction: `O(depth)`.

**Against:**

- Splits are axis-aligned. A diagonal boundary has to be approximated by a staircase.
- Greedy, so no guarantee of the best tree; and searching all trees is out of the question.
- Overfits aggressively without pruning or a depth limit.
- **Unstable** — small changes to the data can change the tree.

That last one deserves the measurement rather than the slogan. On the full 455-example training
set, removing any single example never changed the root test, in 60 out of 60 attempts. Shrink the
training set and the picture reverses: over 30 random subsets of 40 examples, **six different
attributes** turned up as the root. Instability is real, but it is a small-sample phenomenon, and it
appears in the lower levels of the tree long before it reaches the root.

That is precisely the property ensembles exploit.

## Ensembles

The idea: train several models and combine their answers. It helps for two reasons. The ensemble
can express hypotheses no single member can — three linear boundaries voting produces a triangular
region. And more importantly, **it reduces variance**.

The arithmetic is worth seeing. Suppose `K` independent classifiers each get 75% of cases right,
and we take a majority vote:

|   K | ensemble correct |
| --: | ---------------: |
|   1 |           0.7500 |
|   5 |           0.8965 |
|   9 |           0.9511 |
|  17 |           0.9876 |

Five mediocre voters beat one good one. The catch is the word _independent_: real models trained on
the same data share assumptions and therefore share mistakes, so the real gain is smaller. Every
method below is a different trick for making the members disagree more.

### Bagging

Build `K` training sets by sampling `N` examples **with replacement** from the original, train one
model on each, and aggregate — plurality vote for classification, mean for regression.

Bagging reduces variance and does nothing for bias, so it suits models that are unstable and
overfit. Decision trees are the obvious case. It parallelises perfectly.

### Random forests

Bagged trees are often still too similar: if one attribute has a dominant gain it becomes the root
of nearly every tree, and correlated members do not help. A **random forest** adds a second source
of randomness — at each split point, consider only a random subset of the attributes, typically
`√n` of them for classification or `n/3` for regression.

Two consequences. The trees are more diverse, so the variance drops further. And because the
ensemble controls overfitting on its own, the individual trees need no pruning — which, with fewer
attributes per split, makes them _faster_ to build than a single pruned tree.

**ExtraTrees** pushes the same idea further, choosing the split threshold at random rather than
optimally. **Out-of-bag error** comes for free: score each example using only the trees whose
bootstrap sample excluded it, and you have a validation estimate without holding anything out.

Unusually for a complex model, adding trees does not cause overfitting — the error converges rather
than rising. More trees is simply better, until it stops mattering.

### Boosting

Bagging trains its members independently. **Boosting** trains them in sequence, each one focused on
what the previous ones got wrong.

AdaBoost keeps a weight per training example, initially uniform. At each round it trains a weak
learner on the weighted data, measures the weighted error, then **increases the weight of the
misclassified examples** so the next learner concentrates on them. Each learner also gets a vote
weighted by its own accuracy:

    w <- (1/N, ..., 1/N)
    for k = 1 to K:
        h[k] <- Learn(examples, w)
        error <- sum of w[j] over examples h[k] gets wrong
        if error > 1/2: break
        for each j with h[k](xj) = yj:      w[j] <- w[j] · error/(1 - error)
        normalise w
        z[k] <- (1/2) log((1 - error)/error)
    return the weighted-majority hypothesis with weights z

Note the direction of the update: correctly classified examples are scaled _down_, which after
normalisation raises everyone else. And `z[k]` is large when the error is small, so an accurate
weak learner gets a loud vote. The base learner is typically a **decision stump** — a tree of depth
one — and the point is that a pile of barely-better-than-chance rules can compose into a strong
classifier.

Unlike bagging, boosting reduces **bias**, which is why it works with weak learners and why it can
eventually overfit.

### Gradient boosting

The same sequential idea, phrased as optimisation. Instead of reweighting examples, fit each new
tree to the **residuals** of the ensemble so far:

    model <- an initial constant prediction
    for t = 1 to T:
        residuals <- actual - model.predict(data)
        tree <- build a tree predicting those residuals
        model <- model + learning_rate · tree

Each tree is a correction to the running total, scaled down by a learning rate so that no single
one dominates. **XGBoost** is the widely used implementation, adding regularisation on the tree
size and leaf values, second-order gradient information, and engineering for sparse data and
parallel split-finding. On tabular data it remains extremely hard to beat.

## What the ensembles are worth

Measured on the breast-cancer data, cross-validated on the training set and then scored once on the
test set:

| model                |    CV mean | CV std |       test |
| -------------------- | ---------: | -----: | ---------: |
| single tree          |     0.9209 | 0.0327 |     0.9298 |
| bagging, 100 trees   |     0.9559 | 0.0241 |     0.9386 |
| random forest, 100   |     0.9559 | 0.0222 |     0.9561 |
| extra trees, 100     |     0.9603 | 0.0258 |     0.9474 |
| gradient boosting    |     0.9603 | 0.0237 |     0.9649 |
| adaboost, 100 stumps | **0.9669** | 0.0266 | **0.9825** |

Three and a half points of cross-validated accuracy for a hundred copies of a model that was worse
than every other classifier in the course. Note the standard deviations too: the ensembles are not
just more accurate but more consistent, which is the variance reduction showing up directly.

## Compared with the rest of the course

Same dataset, same split, models from the last four weeks:

| model                  |    CV mean |       test |
| ---------------------- | ---------: | ---------: |
| logistic regression    | **0.9780** |     0.9649 |
| adaboost, 100 stumps   |     0.9669 | **0.9825** |
| kNN, k = 9             |     0.9627 |     0.9649 |
| random forest          |     0.9559 |     0.9561 |
| Gaussian naive Bayes   |     0.9362 |     0.9211 |
| decision tree, depth 4 |     0.9295 |     0.9474 |

Two things to take from that table. A single tree is the **worst** model here, and a hundred of
them is the best on the test set — the ensemble is doing all the work. And the two columns disagree
about the winner, which is week 7's lesson restated: 114 test examples means one case is worth 0.9%,
and the CV column with its spread is the more trustworthy of the two.

The through-line for the week: **a decision tree is a weak model that explains itself, and an
ensemble of them is a strong model that does not.** Which of those you need is a question about the
problem, not the algorithm.
