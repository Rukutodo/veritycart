"""Layer 1: rules over text + DOM metrics."""
import re

from .explain import explain

RULES = [
    ("SCARCITY", "low_stock_claim", "medium", 0.7,
     r"\b(only|just)\s+\d+\s+(left|remaining|in stock)\b|\balmost (gone|sold out)\b|\bselling fast\b|\bonly a few left\b|\blow stock\b|\blast (one|chance|few)\b"),
    ("SOCIAL_PROOF", "live_viewers", "medium", 0.7,
     r"\b\d+\s+(people|others|shoppers|customers)\s+(are\s+)?(viewing|looking|watching|have this in)\b[^.]*"),
    ("SOCIAL_PROOF", "recent_purchases", "low", 0.6,
     r"\b\d+\+?\s+(people\s+)?(bought|purchased|sold)\b[^.]*\b(hour|minute|today|day)\b"),
    ("FALSE_URGENCY", "urgency_copy", "medium", 0.7,
     r"\b(hurry|act now|don'?t miss out|limited time|ends (soon|tonight|today|in)|offer expires|deal ends|expires in|before it'?s gone|last chance|now or never|today only)\b"),
    ("CONFIRM_SHAMING", "shaming_decline", "high", 0.85,
     r"\bno thanks?,?\s+i (don'?t|do not|hate|prefer|like|want)\b[^.]*|\bi (don'?t|do not) want to save\b[^.]*|\bno,?\s+i('?ll| will)? (pay|stay|miss)[^.]*"),
    ("BASKET_SNEAKING", "prechecked_addon", "high", 0.8,
     r"\b(automatically added|added automatically|auto-added|pre-?checked|pre-?selected)\b[^.\n]*"),
    ("DRIP_PRICING", "hidden_fee", "medium", 0.55,
     r"\b(convenience|handling|service|processing) (fee|charge)s?\b[^.\n]*[\$₹€£]\s?\d[^.\n]*|[\$₹€£]\s?\d[^.\n]*\b(convenience|handling|processing) (fee|charge)"),
]

GENUINE = re.compile(
    r"\b(ends|until|valid (till|until|through))\s+(on\s+)?(mon|tues|wednes|thurs|fri|satur|sun)day\b|"
    r"\b(ends|until)\s+(on\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b", re.I)
# "Order within 7 hrs 13 mins" is a standard delivery-cutoff notice, not sales pressure.
DELIVERY_CUTOFF = re.compile(r"^\W*order within\b[^!]{0,40}\b(hrs?|hours?|mins?|minutes?)\b[\w\s.]*$", re.I)
TIMER = re.compile(r"\b\d{1,2}:\d{2}(:\d{2})?\b")


def split_sentences(text: str):
    return [s.strip() for s in re.split(r"[\n\r]+|(?<=[.!?])\s+", text) if s.strip()]


def finding(cat, trig, sev, conf, evidence, layer="forensics", bbox=None, **ctx):
    e, a = explain(cat, trig, evidence=evidence, **ctx)
    return dict(category=cat, trigger_type=trig, severity=sev, confidence=conf,
                evidence_text=evidence, explanation=e, advice=a, bbox=bbox, source_layer=layer)


def analyze_text(text: str):
    out = []
    for sent in split_sentences(text):
        if DELIVERY_CUTOFF.search(sent):
            out.append(finding("FALSE_URGENCY", "genuine_deadline", "info", 0.3, sent[:160]))
            continue
        if GENUINE.search(sent):
            out.append(finding("FALSE_URGENCY", "genuine_deadline", "info", 0.3, sent[:160]))
            continue
        for cat, trig, sev, conf, rx in RULES:
            m = re.search(rx, sent, re.I)
            if m:
                out.append(finding(cat, trig, sev, conf, sent[:160]))
        if TIMER.search(sent) and re.search(r"left|remaining|ends|expires|countdown", sent, re.I):
            out.append(finding("FALSE_URGENCY", "rolling_timer", "medium", 0.6, sent[:160]))
    return out


def analyze_dom(dom: dict):
    """dom: {text, timers:[str], stock:[str], checkboxes:[{label,checked}], buttons:[{text,w,h,bg,fg}], small_text:[{text,font_px,contrast}]}"""
    out = analyze_text(dom.get("text", ""))
    for cb in dom.get("checkboxes", []):
        if cb.get("checked") and re.search(r"insurance|protect|warranty|subscribe|add|donat|priority|gift", cb.get("label", ""), re.I):
            out.append(finding("BASKET_SNEAKING", "prechecked_addon", "high", 0.85, cb["label"][:160]))
    for s in dom.get("small_text", []):
        if re.search(r"fee|charge|tax|shipping|handling", s.get("text", ""), re.I) and (
                s.get("font_px", 14) < 11 or s.get("contrast", 7) < 3):
            out.append(finding("DRIP_PRICING", "hidden_fee", "high", 0.8, s["text"][:160]))
    btns = [b for b in dom.get("buttons", []) if len((b.get("text") or "").strip()) >= 2]
    DECLINE = re.compile(r"\b(no|not now|skip|later|cancel|decline|maybe|thanks|continue without|stay)\b", re.I)
    if len(btns) >= 2:
        areas = sorted((((b.get("w", 0) or 0) * (b.get("h", 0) or 0), b) for b in btns), key=lambda x: x[0])
        small, big = areas[0][1], areas[-1][1]
        if areas[0][0] > 0 and areas[-1][0] / areas[0][0] > 4 and DECLINE.search(small["text"]) and not DECLINE.search(big["text"]):
            out.append(finding("INTERFACE_INTERFERENCE", "button_asymmetry", "medium", 0.65,
                               f"'{big.get('text','')}' vs '{small.get('text','')}'"))
    return out


def reload_diff(a: dict, b: dict):
    """Compare timers/stock across two fresh loads. Returns (findings, diff dict)."""
    out, diff = [], {"timers": [], "stock": [], "reset": False, "stock_changed": False}
    ta, tb = a.get("timers", []), b.get("timers", [])
    for x, y in zip(ta, tb):
        diff["timers"].append({"first": x, "second": y})
        if _secs(y) >= _secs(x) - 1 and _secs(x) > 0:  # second load should be lower/equal-ish minus elapsed; ≥ means reset
            diff["reset"] = True
            out.append(finding("FALSE_URGENCY", "timer_reset", "high", 0.95, f"{x} -> {y}", before=x, after=y))
    sa, sb = a.get("stock", []), b.get("stock", [])
    for x, y in zip(sa, sb):
        diff["stock"].append({"first": x, "second": y})
        if x != y:
            diff["stock_changed"] = True
            out.append(finding("SCARCITY", "stock_randomized", "high", 0.9, f"{x} / {y}", before=x, after=y))
    return out, diff


def _secs(t: str) -> int:
    parts = [int(p) for p in re.findall(r"\d+", t)]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    return 0
