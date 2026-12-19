from app.engine import forensics, ml, scorer


def test_scarcity_and_confirmshaming():
    fs = forensics.analyze_text("Only 2 left in stock!\nNo thanks, I hate saving money")
    kinds = {f["trigger_type"] for f in fs}
    assert {"low_stock_claim", "shaming_decline"} <= kinds


def test_genuine_sale_is_low():
    fs = forensics.analyze_text("Festive sale ends Sunday")
    s, v, _ = scorer.score(fs)
    assert v == "Low"


def test_reload_diff_detects_reset():
    fs, diff = forensics.reload_diff({"timers": ["04:48"], "stock": ["Only 2 left"]},
                                     {"timers": ["05:00"], "stock": ["Only 7 left"]})
    assert diff["reset"] and diff["stock_changed"]
    assert scorer.score(fs)[1] == "High"


def test_prechecked_addon():
    fs = forensics.analyze_dom({"checkboxes": [{"checked": True, "label": "Add protection plan"}]})
    assert fs[0]["category"] == "BASKET_SNEAKING"


def test_ml_flags_manipulative():
    m = ml.train()
    assert m["f1"] > 0.7
    assert ml.classify("Hurry only 3 left, order now")[0] > 0.5


def test_reviews_and_fragments_are_not_flagged():
    for t in ["10 months ago", "Just wow!", "In stock", "Frequently bought together", "Service fee is included in the price"]:
        fs = forensics.analyze_text(t) + ml.analyze_sentences([t])
        assert not [f for f in fs if f["severity"] != "info"], t


def test_ml_only_evidence_never_reaches_high():
    fs = [dict(category="X", trigger_type="ml_text", severity="high", confidence=0.9, evidence_text="a",
               explanation="", advice="", source_layer="tfidf")] * 4
    assert scorer.score(fs)[1] != "High"


def test_equal_size_buttons_do_not_crash():
    b = [{"text": "Add to cart", "w": 100, "h": 40}, {"text": "Buy now", "w": 100, "h": 40}, {"text": "No thanks", "w": 20, "h": 10}]
    forensics.analyze_dom({"buttons": b})
    forensics.analyze_dom({"buttons": [{"text": "Aa", "w": 50, "h": 50}] * 4})
