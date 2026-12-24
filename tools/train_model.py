"""Trains the small model inside Scam-Sentinel and writes js/model.js. Run: python tools/train_model.py path/to/sms.tsv

Data: the SMS Spam Collection (Almeida and Hidalgo, 2011), UCI Machine Learning Repository, DOI 10.24432/C5CC84,
licence CC BY 4.0. 5,574 real text messages: 4,827 genuine ("ham") and 747 unwanted ("spam", which mixes adverts and scams).
The messages themselves are not copied into this repository; only the learned word weights are.

Method: each message becomes a list of yes/no answers ("does it contain this word?"), and logistic regression learns a
weight for each word. A positive weight pushes towards "unwanted", a negative one towards "genuine". This is small enough
to run in the browser and simple enough to show which words mattered.

Limits, shown on the app's About screen: the messages are from 2011 or earlier, they are texts rather than emails, and
"spam" is not the same as "scam". The model therefore only ever raises a grey result to amber. It never gives red and
never lowers a result.
"""
import json, pathlib, re, sys
import numpy as np
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split

ROOT = pathlib.Path(__file__).resolve().parent.parent
rows = [l.rstrip("\n").split("\t", 1) for l in open(sys.argv[1], encoding="utf-8") if "\t" in l]
y = np.array([1 if r[0] == "spam" else 0 for r in rows])
texts = [r[1] for r in rows]


def tokens(text):
    """Must match tokens() in js/agents.js exactly: lower case, links and numbers replaced by a marker, words of 2+ letters."""
    t = text.lower()
    t = re.sub(r"(https?://|www\.)\S+", " xlink ", t)
    t = re.sub(r"£\s?\d[\d,.]*", " xmoney ", t)
    t = re.sub(r"\d{5,}", " xlongnumber ", t)
    t = re.sub(r"\d+", " xnumber ", t)
    return re.findall(r"[a-z]{2,}", t)


train_x, test_x, train_y, test_y = train_test_split(texts, y, test_size=0.2, random_state=7, stratify=y)
vec = CountVectorizer(analyzer=tokens, binary=True, min_df=4)
model = LogisticRegression(C=3.0, max_iter=2000, class_weight="balanced")
model.fit(vec.fit_transform(train_x), train_y)

prob = model.predict_proba(vec.transform(test_x))[:, 1]
THRESHOLD = 0.9  # high on purpose: the model should speak up only when it is confident
flag = prob >= THRESHOLD
result = {
    "test_messages": int(len(test_y)), "test_unwanted": int(test_y.sum()), "test_genuine": int((1 - test_y).sum()),
    "unwanted_caught": int((flag & (test_y == 1)).sum()), "genuine_wrongly_flagged": int((flag & (test_y == 0)).sum()),
}
vocab = vec.get_feature_names_out()
weights = {w: round(float(c), 3) for w, c in zip(vocab, model.coef_[0]) if abs(c) >= 0.05}
out = {
    "name": "Scam-Sentinel word model", "trained": "2026-12-24", "threshold": THRESHOLD, "bias": round(float(model.intercept_[0]), 3),
    "data": "SMS Spam Collection (Almeida and Hidalgo, 2011), UCI Machine Learning Repository, CC BY 4.0, doi:10.24432/C5CC84",
    "training_messages": int(len(train_y)), "evaluation": result, "weights": weights,
}
text = "/* model.js - made by tools/train_model.py. Do not edit by hand.\n * Word weights learned from the SMS Spam Collection (Almeida and Hidalgo, 2011; UCI; CC BY 4.0). No messages are stored here. */\n"
text += "(function (global) {\n  const M = " + json.dumps(out, separators=(",", ":"), ensure_ascii=True) + ";\n"
text += "  if (typeof module !== \"undefined\" && module.exports) module.exports = M;\n  global.SSModel = M;\n})(typeof window !== \"undefined\" ? window : globalThis);\n"
(ROOT / "js" / "model.js").write_text(text, encoding="utf-8")
print(json.dumps(result), len(weights), "words kept")
top = sorted(weights.items(), key=lambda kv: -kv[1])
print("most 'unwanted':", [w for w, _ in top[:15]]); print("most 'genuine':", [w for w, _ in top[-10:]])
