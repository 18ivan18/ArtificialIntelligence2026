"""Reference values for the naive Bayes page (08_naive_bayes).

Writes two files:

- src/data/tweets.json: what the tweet widget needs. The notebook's split of the airline tweets
  (random_state=101, stratified, 20% test), the scikit-learn stop words, the vocabulary
  CountVectorizer builds on the training tweets, every term's count in each class, and the test
  tweets themselves.
- src/lib/__fixtures__/nb.json: scikit-learn's answers, so that src/lib/nb.test.ts can check the
  site's tokenizer and models against them: CategoricalNB on PlayTennis for every one of the 36
  possible days, and the tokens and scores of every test tweet.

Needs numpy, pandas and scikit-learn. Regenerate with `npm run reference:nb` (set PYTHON to choose
the interpreter).
"""
import itertools
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import CountVectorizer, ENGLISH_STOP_WORDS
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import CategoricalNB, MultinomialNB

ROOT = Path(__file__).resolve().parents[2]
TOPIC = ROOT / "08_naive_bayes"
DATA = ROOT / "site" / "src" / "data"
out = {}

# ---------- PlayTennis (notebook part 2) ----------
tennis = pd.read_csv(TOPIC / "data" / "play_tennis.csv")
attributes = {"outlook": ["Sunny", "Overcast", "Rain"], "temperature": ["Hot", "Mild", "Cool"],
              "humidity": ["High", "Normal"], "wind": ["Weak", "Strong"]}
codes = np.column_stack([tennis[a].map(v.index).to_numpy() for a, v in attributes.items()])
play = (tennis["play"] == "yes").astype(int).to_numpy()          # 0 = no, 1 = yes, sorted like sklearn
days = np.array(list(itertools.product(*[range(len(v)) for v in attributes.values()])))
out["tennis"] = {
    "X": codes.tolist(), "y": play.tolist(), "days": days.tolist(),
    "jll": {f"{a:g}": CategoricalNB(alpha=a, min_categories=[len(v) for v in attributes.values()])
            .fit(codes, play)._joint_log_likelihood(days).tolist() for a in (1.0, 0.5, 2.0)},
}

# ---------- the airline tweets (notebook part 2) ----------
tweets = pd.read_csv(TOPIC / "data" / "airline_tweets.csv")
text, sentiment = tweets["text"].values, tweets["airline_sentiment"].values
X_train, X_test, y_train, y_test = train_test_split(
    text, sentiment, test_size=0.2, random_state=101, stratify=sentiment)
vectorizer = CountVectorizer(stop_words="english")
train_counts = vectorizer.fit_transform(X_train)
test_counts = vectorizer.transform(X_test)
model = MultinomialNB().fit(train_counts, y_train)
classes = list(model.classes_)
analyzer = vectorizer.build_analyzer()
predicted = model.predict(test_counts)
terms = vectorizer.get_feature_names_out()

(DATA / "tweets.json").write_text(json.dumps({
    "classes": classes,
    "stopWords": sorted(ENGLISH_STOP_WORDS),
    "vocabulary": " ".join(terms),
    # counts[t * 3 + c]: occurrences of term t in the training tweets of class c
    "counts": model.feature_count_.T.astype(int).ravel().tolist(),
    "classDocs": model.class_count_.astype(int).tolist(),
    "test": [[t, classes.index(c)] for t, c in zip(X_test, y_test)],
}, ensure_ascii=False, separators=(",", ":")))

out["tweets"] = {
    "vocabularySize": len(terms),
    "tokens": [" ".join(analyzer(t)) for t in X_test],
    "jll": model._joint_log_likelihood(test_counts).tolist(),
    "predicted": [classes.index(p) for p in predicted],
    "accuracy": float((predicted == y_test).mean()),
    "baseline": float((y_test == "negative").mean()),
    "recall": {c: float(np.mean(predicted[y_test == c] == c)) for c in classes},
}
print(json.dumps(out))
