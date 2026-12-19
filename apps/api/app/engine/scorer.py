SEV_W = {"info": 0, "low": 8, "medium": 18, "high": 32}


def dedupe(findings):
    seen, out = set(), []
    for f in findings:
        k = (f["category"], f["trigger_type"], f["evidence_text"][:60])
        if k not in seen:
            seen.add(k)
            out.append(f)
    return out


def score(findings):
    raw = sum(SEV_W.get(f["severity"], 0) * f["confidence"] for f in findings)
    s = int(min(100, round(raw * 1.3)))
    if findings and all(f["source_layer"] == "tfidf" for f in findings):
        s = min(s, 35)  # text-classifier hits with no corroborating rule/DOM/reload evidence
    if any(f["trigger_type"] in ("timer_reset", "stock_randomized") for f in findings):
        s = max(s, 80)  # confirmed fabrication
    verdict = "High" if s >= 60 else "Moderate" if s >= 28 else "Low"
    label = {"High": "Artificial urgency / dark pattern", "Moderate": "Mild sales pressure",
             "Low": "Looks genuine"}[verdict]
    return s, verdict, label
