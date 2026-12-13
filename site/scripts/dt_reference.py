"""Reference values for the decision-tree page (09_decision_trees).

- ID3 on the fourteen days: run with the notebook's own entropy, information_gain and build_tree.
- Split points and XOR: computed with the notebook's entropy.
- Gain ratio: the standard formula (the notebook does not implement it).
- Decision regions: a fixed 2D dataset (written to src/data/dt2d.json), with scikit-learn's
  DecisionTreeClassifier at every depth, for both criteria.
- Majority vote: the notebook's formula.

src/lib/dtree.test.ts checks the site against this. Regenerate with `npm run reference:dt`.
"""
import contextlib
import io
import json
from math import comb, log2
from pathlib import Path

import numpy as np
from sklearn.tree import DecisionTreeClassifier

ROOT = Path(__file__).resolve().parents[2]
NOTEBOOK = ROOT / "09_decision_trees" / "09_decision_trees.ipynb"
cells = ["".join(c["source"]) for c in json.loads(NOTEBOOK.read_text())["cells"] if c["cell_type"] == "code"]
env = {"__name__": "reference"}
with contextlib.redirect_stdout(io.StringIO()):
    exec(next(c for c in cells if "import pandas" in c), env)
    for marker in ("weather = pd.DataFrame(", "def entropy(", "def build_tree("):
        exec(next(c for c in cells if marker in c), env)

pd = env["pd"]
weather, attributes = env["weather"], env["attributes"]
entropy, information_gain, build_tree = env["entropy"], env["information_gain"], env["build_tree"]
out = {}

# ---------- ID3 on the fourteen days ----------
out["rows"] = weather.to_dict(orient="records")
out["rootEntropy"] = entropy(weather["play"])
out["entropyExamples"] = {
    "pure": entropy(["yes"] * 5), "even": entropy(["yes", "no"]), "die4": entropy(["a", "b", "c", "d"]),
    "skewed": entropy(["yes"] * 99 + ["no"]),
}
out["tree"] = build_tree(weather, attributes)

nodes = []  # the gains at every internal node, keyed by the path that leads there


def walk(data, attrs, path):
    if data["play"].nunique() == 1 or not attrs:
        return
    gains = {a: information_gain(data, a) for a in attrs}
    best = max(attrs, key=lambda a: gains[a])
    nodes.append({"path": path, "entropy": entropy(data["play"]), "gains": gains, "best": best})
    for value, subset in data.groupby(best):
        walk(subset, [a for a in attrs if a != best], path + [[best, value]])


walk(weather, attributes, [])
out["nodes"] = nodes

# The multivalued trap: a unique ID per day, with gain and gain ratio at the root.
with_day = weather.assign(day=[f"D{i + 1}" for i in range(len(weather))])


def split_info(data, attribute):
    return entropy(data[attribute])


out["dayAttribute"] = {
    a: {"gain": information_gain(with_day, a), "gainRatio": information_gain(with_day, a) / split_info(with_day, a)}
    for a in attributes + ["day"]
}

# ---------- continuous attributes: the same days, numerically (weather.numeric) ----------
numeric = {
    "humidity": [85, 90, 86, 96, 80, 70, 65, 95, 70, 80, 70, 90, 75, 91],
    "temperature": [85, 80, 83, 70, 68, 65, 64, 72, 69, 75, 75, 72, 81, 71],
}
labels = list(weather["play"])
out["numeric"] = {}
for name, values in numeric.items():
    distinct = sorted(set(values))
    gains = []
    for a, b in zip(distinct, distinct[1:]):
        t = (a + b) / 2
        left = [l for v, l in zip(values, labels) if v <= t]
        right = [l for v, l in zip(values, labels) if v > t]
        rem = len(left) / len(labels) * entropy(left) + len(right) / len(labels) * entropy(right)
        gains.append([t, entropy(labels) - rem])
    out["numeric"][name] = {"values": values, "gains": gains}

# ---------- XOR: no gain at the root, all the gain one level down ----------
xor = pd.DataFrame([(a, b, "yes" if a != b else "no") for a in ("0", "1") for b in ("0", "1") for _ in range(2)],
                   columns=["A", "B", "play"])
out["xor"] = {
    "root": {a: information_gain(xor, a) for a in ("A", "B")},
    "afterA": {v: information_gain(subset, "B") for v, subset in xor.groupby("A")},
}

# ---------- decision regions: a fixed noisy 2D dataset, and scikit-learn's trees on it ----------
rng = np.random.default_rng(9)


def sample(n):
    pts = np.round(rng.random((n, 2)), 3)
    inside = (pts[:, 0] - 0.48) ** 2 + (pts[:, 1] - 0.52) ** 2 < 0.09
    label = inside.astype(int)
    flip = rng.random(n) < 0.12  # label noise: what a deep tree will memorise
    return pts, np.where(flip, 1 - label, label)


Xtr, ytr = sample(180)
Xte, yte = sample(180)
data_2d = {"train": [[float(x), float(y), int(c)] for (x, y), c in zip(Xtr, ytr)],
           "test": [[float(x), float(y), int(c)] for (x, y), c in zip(Xte, yte)]}
(ROOT / "site" / "src" / "data" / "dt2d.json").write_text(json.dumps(data_2d))
out["sklearn"] = {}
for criterion in ("entropy", "gini"):
    rows = []
    for depth in list(range(1, 13)) + [None]:
        m = DecisionTreeClassifier(criterion=criterion, max_depth=depth, random_state=0).fit(Xtr, ytr)
        rows.append({"depth": depth, "leaves": int(m.get_n_leaves()), "train": m.score(Xtr, ytr), "test": m.score(Xte, yte)})
    out["sklearn"][criterion] = rows

# pre-pruning by minimum examples (README's K = min_samples_split), and the cost-complexity path
out["sklearnMinSplit"] = []
for K in (2, 5, 10, 20, 40, 80):
    m = DecisionTreeClassifier(criterion="entropy", min_samples_split=K, random_state=0).fit(Xtr, ytr)
    out["sklearnMinSplit"].append({"K": K, "leaves": int(m.get_n_leaves()), "train": m.score(Xtr, ytr)})
out["sklearnMinImpurity"] = []
for G in (0.002, 0.005, 0.01, 0.02, 0.04):
    m = DecisionTreeClassifier(criterion="entropy", min_impurity_decrease=G, random_state=0).fit(Xtr, ytr)
    out["sklearnMinImpurity"].append({"G": G, "leaves": int(m.get_n_leaves()), "train": m.score(Xtr, ytr), "test": m.score(Xte, yte)})
path = DecisionTreeClassifier(criterion="entropy", random_state=0).cost_complexity_pruning_path(Xtr, ytr)
out["sklearnCcp"] = {"alphas": [float(a) for a in path.ccp_alphas], "impurities": [float(i) for i in path.impurities]}

# ---------- majority vote of K independent 75% classifiers ----------
out["vote"] = {K: sum(comb(K, i) * 0.75 ** i * 0.25 ** (K - i) for i in range(K // 2 + 1, K + 1)) for K in (1, 3, 5, 9, 17, 31)}

print(json.dumps(out, indent=1))
