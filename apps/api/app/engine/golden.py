"""Golden eval: run the sentence-level pipeline on labeled lines. 1 = manipulative, 0 = ordinary page text.
Run: python -m tests.golden"""
from . import forensics, ml, scorer

MANIPULATIVE = [
    "Only 2 left in stock!", "Hurry! Offer ends in 05:00", "14 people are viewing this right now",
    "No thanks, I hate saving money", "Almost gone - order now", "Selling fast, don't miss out",
    "23 people bought this in the last hour", "Last chance to grab this deal", "Limited time only, act now",
    "Deal ends tonight, hurry", "Your cart will expire in 04:59", "Flash sale ends in 10 minutes",
    "Only 3 items remaining at this price", "Today only! Prices go up at midnight", "Act fast before this sells out",
    "No, I don't want to save money", "Someone just bought this - order soon", "8 shoppers are looking at this item right now",
    "Offer expires in 10 minutes, hurry up", "Hot item! 50 sold in the last 2 hours", "Only 1 left - buy before it's gone",
    "Limited stock! Order within 10 minutes", "Almost sold out, 2 left", "Don't miss out on this exclusive offer",
    "Hurry, deal of the day ends soon", "Stock running out fast",
]
ORDINARY = [
    "10 months ago", "Just wow!", "Awesome product", "Worth every penny", "Good quality, fast delivery", "Highly recommended",
    "Very bad experience", "Certified Buyer, Mumbai", "Reviewed in India on 3 March 2025", "4.3 out of 5 stars", "1,245 ratings",
    "Nice phone, battery is great", "Read more", "Helpful", "Report abuse", "Verified Purchase", "Value for money",
    "Add to cart", "Buy now", "Free delivery on orders above 499", "Returns accepted within 30 days", "Sold by RetailNet",
    "Festive sale ends Sunday", "Winter sale runs until January 15", "Weekend offer: 10% off until Monday",
    "Battery life up to 10 hours", "Machine washable, 100% cotton", "Available in three colours", "Product weighs 1.2 kg",
    "Size guide", "Estimated delivery in 3-5 business days", "In stock", "Compare with similar items", "Customer questions and answers",
    "Sign in to view your orders", "Secure checkout with multiple payment options", "Warranty: 1 year manufacturer warranty",
    "Top reviews from India", "5 stars", "Great sound but a bit pricey", "Delivered on time", "Not as described",
    "Pay on delivery available", "Gift wrapping available", "Frequently bought together", "Specifications", "Home & Kitchen",
    "No thanks", "Continue shopping", "Price: $59.99", "Brand: Sony", "People also viewed these products",
    "Order within 7 hrs 13 mins.", "Many customers bought this item together with a case", "Service fee is included in the price", "Last updated 2 days ago",
    "Rated 4 stars by 200 people", "Ships in 2 days", "Only available in black", "Only genuine products sold here",
]


def flagged(text: str) -> bool:
    fs = forensics.analyze_text(text)
    fs += ml.analyze_sentences([text], covered=[f["evidence_text"][:60] for f in fs])
    fs = [f for f in scorer.dedupe(fs) if f["severity"] != "info"]
    return scorer.score(fs)[1] != "Low" or bool(fs)


def evaluate():
    from sklearn.metrics import roc_auc_score
    X = MANIPULATIVE + ORDINARY
    y = [1] * len(MANIPULATIVE) + [0] * len(ORDINARY)
    pred = [flagged(t) for t in X]
    scores = []
    for t in X:
        fs = forensics.analyze_text(t)
        fs += ml.analyze_sentences([t], covered=[f["evidence_text"][:60] for f in fs])
        scores.append(scorer.score(scorer.dedupe(fs))[0])
    tp = sum(1 for p, l in zip(pred, y) if p and l); fp = sum(1 for p, l in zip(pred, y) if p and not l)
    fn = sum(1 for p, l in zip(pred, y) if not p and l)
    prec = tp / (tp + fp) if tp + fp else 0.0; rec = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
    return dict(accuracy=round((tp + len(ORDINARY) - fp) / len(X), 3), precision=round(prec, 3), recall=round(rec, 3),
                f1=round(f1, 3), roc_auc=round(float(roc_auc_score(y, scores)), 3),
                hard_negatives=dict(correct=len(ORDINARY) - fp, total=len(ORDINARY),
                                    accuracy=round((len(ORDINARY) - fp) / len(ORDINARY), 3)))
