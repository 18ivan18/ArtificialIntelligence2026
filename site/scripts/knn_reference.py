"""Reference values for the kNN page (07_kNN_model_evaluation).

- The wine data and the notebook's train/test split (random_state=7, stratified), written to
  src/data/wine.json for the widgets.
- The notebook's experiments, rerun: raw against standardised, 10-fold CV over k (one run, with the
  fold scores, and the mean over 20 shuffles), the noise features, and the imbalanced example.
- scikit-learn's kNN on the same data, folds and settings, so that src/lib/knn.test.ts can check the
  site's own kNN, standardisation and cross-validation against it.
- The notebook's own KDTree class (executed from the notebook), its measured costs, and its answers
  on fixed random data, for checking the site's kd-tree.

Needs numpy and scikit-learn. Regenerate with `npm run reference:knn` (set PYTHON to choose the
interpreter).
"""
import json
from pathlib import Path

import numpy as np
from sklearn.datasets import load_wine
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.metrics import precision_recall_fscore_support

ROOT = Path(__file__).resolve().parents[2]
NOTEBOOK = ROOT / "07_kNN_model_evaluation" / "07_kNN_model_evaluation.ipynb"
cells = ["".join(c["source"]) for c in json.loads(NOTEBOOK.read_text())["cells"] if c["cell_type"] == "code"]

wine = load_wine()
X, y = wine.data, wine.target
names = list(wine.feature_names)
idx = np.arange(len(y))
tr, te = train_test_split(idx, test_size=0.2, random_state=7, stratify=y)
X_train, X_test, y_train, y_test = X[tr], X[te], y[tr], y[te]
K_VALUES = [1, 3, 5, 9, 15, 25, 35, 51]
out = {"kValues": K_VALUES}

# ---------- the data the widgets draw ----------
data = {"features": names, "classes": list(wine.target_names), "X": X.round(4).tolist(), "y": y.tolist(),
        "train": tr.tolist(), "test": te.tolist()}
(ROOT / "site" / "src" / "data" / "wine.json").write_text(json.dumps(data))


def knn(k, scaled=True):
    return make_pipeline(StandardScaler(), KNeighborsClassifier(k)) if scaled else KNeighborsClassifier(k)


# ---------- scaling, all thirteen features, k = 5 ----------
out["scaling"] = {label: {"train": knn(5, s).fit(X_train, y_train).score(X_train, y_train),
                          "test": knn(5, s).fit(X_train, y_train).score(X_test, y_test)}
                  for label, s in (("raw", False), ("standardised", True))}
out["std"] = dict(zip(names, X.std(axis=0).tolist()))

# ---------- choosing k: one run of 10-fold CV, with every fold's score, and 20 shuffles ----------
folds = StratifiedKFold(n_splits=10, shuffle=True, random_state=0)
out["foldsOfTrain"] = [test.tolist() for _, test in folds.split(X_train, y_train)]   # positions in X_train
out["cv"] = []
for k in K_VALUES:
    scores = cross_val_score(knn(k), X_train, y_train, cv=folds)
    model = knn(k).fit(X_train, y_train)
    out["cv"].append({"k": k, "folds": scores.tolist(), "train": model.score(X_train, y_train),
                      "test": model.score(X_test, y_test)})
means = {k: [] for k in K_VALUES}
for seed in range(20):
    f = StratifiedKFold(n_splits=10, shuffle=True, random_state=seed)
    for k in K_VALUES:
        means[k].append(cross_val_score(knn(k), X_train, y_train, cv=f).mean())
out["repeated"] = [{"k": k, "mean": float(np.mean(means[k])), "sd": float(np.std(means[k]))} for k in K_VALUES]

# ---------- the two-feature views: scikit-learn's answers for the site's kNN to match ----------
def two(a, b):
    cols = [names.index(a), names.index(b)]
    s = StandardScaler().fit(X_train[:, cols])
    Ztr, Zte = s.transform(X_train[:, cols]), s.transform(X_test[:, cols])
    res = {"cols": cols}
    for label, (A, B) in (("standardised", (Ztr, Zte)), ("raw", (X_train[:, cols], X_test[:, cols]))):
        rows = []
        for k in range(1, 52, 2):
            m = KNeighborsClassifier(k).fit(A, y_train)
            rows.append({"k": k, "train": m.score(A, y_train), "test": m.score(B, y_test),
                         "proba": m.predict_proba(B).round(6).tolist()})
        res[label] = rows
    return res


out["pairExplorer"] = two("flavanoids", "color_intensity")
out["pairScaling"] = two("flavanoids", "proline")

# ---------- the curse of dimensionality: the notebook's noise experiment ----------
noise_rng = np.random.default_rng(0)
out["noise"] = []
for extra in [0, 5, 13, 50, 100, 200, 500]:
    d = np.c_[X, noise_rng.normal(size=(len(X), extra))] if extra else X
    a, b, c, e = train_test_split(d, y, test_size=0.2, random_state=7, stratify=y)
    out["noise"].append({"extra": extra, "test": knn(5).fit(a, c).score(b, e)})

# ---------- when accuracy lies: the notebook's imbalanced example ----------
positive, negative = np.where(y == 2)[0], np.where(y != 2)[0]
keep = np.random.default_rng(3).choice(positive, 12, replace=False)
subset = np.concatenate([negative, keep])
Xr, yr = X[subset], (y[subset] == 2).astype(int)
r_tr, r_te = train_test_split(np.arange(len(yr)), test_size=0.4, random_state=2, stratify=yr)
model = knn(5).fit(Xr[r_tr], yr[r_tr])
votes = model.predict_proba(Xr[r_te])[:, 1]
p, r, f, _ = precision_recall_fscore_support(yr[r_te], model.predict(Xr[r_te]), average="binary", zero_division=0)
out["rare"] = {"subset": subset.tolist(), "train": r_tr.tolist(), "test": r_te.tolist(),
               "truth": yr[r_te].tolist(), "votes": votes.round(6).tolist(),
               "standardised": {"accuracy": model.score(Xr[r_te], yr[r_te]), "precision": p, "recall": r, "f1": f}}

# ---------- the kd-tree: the notebook's own class, its costs, and its answers ----------
env = {"np": np}
exec(next(c for c in cells if "class KDTree" in c), env)
KDTree = env["KDTree"]
g = np.random.default_rng(11)
pts, qs = g.random((300, 2)).round(4), g.random((25, 2)).round(4)
tree = KDTree(pts)
out["kdCases"] = {"points": pts.tolist(), "queries": qs.tolist(), "answers": []}
for q in qs:
    for k in (1, 5, 12):
        found = tree.query(q, k)
        out["kdCases"]["answers"].append({"k": k, "indices": [i for _, i in found], "computed": tree.computed})
cost = []
for n in [1_000, 3_000, 10_000, 30_000, 100_000]:
    t = KDTree(np.random.default_rng(0).random((n, 2)))
    probes = np.random.default_rng(1).random((200, 2))
    cost.append({"n": n, "measured": float(np.mean([(t.query(q, 10), t.computed)[1] for q in probes]))})
share = []
for d in [2, 3, 5, 8, 10, 12, 16, 20]:
    t = KDTree(np.random.default_rng(0).random((20_000, d)))
    probes = np.random.default_rng(1).random((40, d))
    share.append({"d": d, "share": float(np.mean([(t.query(q, 10), t.computed)[1] for q in probes]) / 20_000)})
out["kdCost"], out["kdShare"] = cost, share

print(json.dumps(out))
