"""Layer 2: TF-IDF (word+char) + Logistic Regression with top trigger-word explainability."""
import csv
import re
import time

import joblib
import numpy as np
from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_recall_fscore_support, roc_auc_score
from sklearn.model_selection import train_test_split

from ..config import DATA_DIR, MODEL_PATH
from .forensics import finding

MANIP = [
    "Only 2 left in stock!", "Hurry! Offer ends in 05:00", "14 people are viewing this right now",
    "No thanks, I hate saving money", "Almost gone - order now", "Selling fast, don't miss out",
    "23 people bought this in the last hour", "Last chance to grab this deal", "Limited time only, act now",
    "Only 1 left - buy before it's gone", "Deal ends tonight, hurry", "Don't miss out on this exclusive offer",
    "No, I don't want to save money", "No thanks, I prefer paying full price", "Your cart will expire in 04:59",
    "Hot item! 50 sold in the last 2 hours", "Only a few left at this price", "Flash sale ends in minutes",
    "Someone just bought this - order soon", "8 shoppers are looking at this item right now",
    "I'll pass on free shipping", "Offer expires in 10 minutes, hurry up", "Stock running out fast",
    "Hurry, only 3 items remaining", "Today only! Prices go up at midnight", "Act fast before this sells out",
    "No, I like missing out on deals", "People are buying this right now", "Last one in stock, grab it now",
    "Countdown: deal disappears in 02:30", "Don't lose this deal - complete your order now",
    "Limited stock! Order within 10 minutes", "Almost sold out, 2 left", "Only today: extra 20% off, hurry",
]
GENUINE = [
    "Festive sale ends Sunday", "Free delivery on orders above 499", "Add to cart", "Product description and specifications",
    "Customer reviews and ratings", "Returns accepted within 30 days", "Sale valid until December 31",
    "Compare with similar items", "Size guide and fit information", "Sign in to view your orders",
    "Estimated delivery in 3-5 business days", "This item ships from our warehouse", "Battery life up to 10 hours",
    "Machine washable, 100% cotton", "Available in three colours", "Contact customer support",
    "Subscribe to our newsletter for updates", "Secure checkout with multiple payment options",
    "Winter sale runs until January 15", "Warranty: 1 year manufacturer warranty", "Order total includes all taxes",
    "Track your package", "Frequently asked questions", "Related products you may like", "In stock and ready to ship",
    "Gift wrapping available on request", "Pay on delivery available", "Read our privacy policy",
    "Seller information and ratings", "Weekend offer: 10% off until Monday", "No thanks", "Continue shopping",
    "Free returns on all orders", "Product weighs 1.2 kg",
]


def _vec():
    return (TfidfVectorizer(ngram_range=(1, 2), lowercase=True, sublinear_tf=True),
            TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True))


DATASET = DATA_DIR / "datasets" / "yada" / "dataset.tsv"
CAT_MAP = {"Scarcity": ("SCARCITY", "low_stock_claim"), "Social Proof": ("SOCIAL_PROOF", "live_viewers"),
           "Urgency": ("FALSE_URGENCY", "urgency_copy"), "Misdirection": ("INTERFACE_INTERFERENCE", "ml_text"),
           "Obstruction": ("INTERFACE_INTERFERENCE", "ml_text"), "Sneaking": ("BASKET_SNEAKING", "ml_text"),
           "Forced Action": ("FORCED_ACTION", "ml_text")}


def _load_data():
    X, y, cats = [], [], []
    if DATASET.exists():
        for r in csv.DictReader(open(DATASET, encoding="utf-8"), delimiter="\t"):
            t = (r["text"] or "").strip()
            if t:
                X.append(t); y.append(int(r["label"])); cats.append(r["Pattern Category"])
    # hand-written seeds cover confirmshaming / fixed-deadline cases the dataset lacks
    X += MANIP + GENUINE
    y += [1] * len(MANIP) + [0] * len(GENUINE)
    cats += ["Confirmshaming" if "thanks" in t.lower() or "I don't want" in t else "Urgency" for t in MANIP] + ["Not Dark Pattern"] * len(GENUINE)
    return X, y, cats


def _fit(X, y):
    w, c = _vec()
    m = LogisticRegression(C=5, max_iter=1000).fit(hstack([w.fit_transform(X), c.fit_transform(X)]), y)
    return w, c, m


def train():
    t0 = time.time()
    X, y, cats = _load_data()
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=7, stratify=y)
    w, c, m = _fit(Xtr, ytr)
    Hte = hstack([w.transform(Xte), c.transform(Xte)])
    p, r, f, _ = precision_recall_fscore_support(yte, m.predict(Hte), average="binary", zero_division=0)
    acc = float(accuracy_score(yte, m.predict(Hte))); auc = float(roc_auc_score(yte, m.predict_proba(Hte)[:, 1]))
    # refit on everything for serving; category model only on dark rows
    w, c, m = _fit(X, y)
    dark = [(t, k) for t, k, l in zip(X, cats, y) if l == 1]
    cw, cc, cm = _fit([t for t, _ in dark], [k for _, k in dark])
    joblib.dump((w, c, m, (cw, cc, cm)), MODEL_PATH)
    return dict(model_name="tfidf_logreg", precision=float(p), recall=float(r), f1=float(f), accuracy=acc, roc_auc=auc,
                train_seconds=round(time.time() - t0, 1), classes=sorted({k for _, k in dark}),
                dataset_version=f"yada2022+seed n={len(X)}")


# ML alone is not evidence: a short fragment must also carry a concrete pressure cue.
CUE = re.compile(
    r"\b\d+\s*(left|remaining|in stock|people|others|shoppers|customers|viewing|watching|sold|bought|items?|units?|min(ute)?s?|hours?|hrs?|secs?)\b|"
    r"\b\d{1,2}:\d{2}\b|"
    r"\b(hurry|act (now|fast)|last chance|limited (time|stock|offer|edition)|expires?|ends? (in|soon|tonight|today|at midnight)|"
    r"sells? out|sold out|running out|almost (gone|sold)|don'?t miss|selling fast|before it'?s gone|right now|just bought|today only|"
    r"only (a few|\d+) |no,? thanks?,? i|i (hate|don'?t want)|while (stocks|supplies) last|few left|going fast)\b", re.I)

_cache = None


def _load():
    global _cache
    if _cache is None:
        if not MODEL_PATH.exists():
            train()
        _cache = joblib.load(MODEL_PATH)
    return _cache


def classify(sentence: str):
    w, c, m, _ = _load()
    X = hstack([w.transform([sentence]), c.transform([sentence])])
    prob = float(m.predict_proba(X)[0][1])
    names = np.array(list(w.get_feature_names_out()))
    coefs = m.coef_[0][: len(names)]
    idx = X.tocsr()[:, : len(names)].nonzero()[1]
    top = sorted(idx, key=lambda i: -coefs[i])[:3]
    words = [names[i] for i in top if coefs[i] > 0]
    return prob, words


def analyze_sentences(sentences, covered=()):
    out = []
    for s in sentences:
        if len(s.split()) < 3 or any(s[:60] == k for k in covered) or not CUE.search(s):
            continue
        p, words = classify(s)
        if p >= 0.85:
            cw, cc, cm = _load()[3]
            k = cm.predict(hstack([cw.transform([s]), cc.transform([s])]))[0]
            cat, trig = CAT_MAP.get(k, ("CONFIRM_SHAMING", "shaming_decline") if k == "Confirmshaming" else ("FALSE_URGENCY", "ml_text"))
            if cat in ("INTERFACE_INTERFERENCE", "FORCED_ACTION") and p < 0.95:
                continue  # noisy labels in source data; require very high confidence
            out.append(finding(cat, trig if cat in ("CONFIRM_SHAMING",) else "ml_text", "medium",
                               round(p * 0.85, 2), s[:160], layer="tfidf", words=", ".join(words)))
    return out
