"""Evidence-based explanation templates keyed by (category, trigger_type). No LLM."""

TEMPLATES = {
    ("FALSE_URGENCY", "timer_reset"): (
        "This countdown reset from {before} to {after} on a fresh reload, so the deadline is fabricated to rush you.",
        "Ignore the timer and compare prices before buying.",
    ),
    ("FALSE_URGENCY", "rolling_timer"): (
        "A countdown timer ('{evidence}') with no fixed end date is a common sign of a rolling, artificial deadline.",
        "Reload the page later; if the timer starts over, the deadline is not real.",
    ),
    ("FALSE_URGENCY", "urgency_copy"): (
        "Urgency wording ('{evidence}') pressures you to decide immediately.",
        "Take a break and compare the price elsewhere before committing.",
    ),
    ("FALSE_URGENCY", "genuine_deadline"): (
        "A fixed calendar deadline ('{evidence}') looks like a normal sale, not a resetting timer.",
        "Fine to plan around, but confirm the regular price first.",
    ),
    ("SCARCITY", "stock_randomized"): (
        "The stock count changed from '{before}' to '{after}' between two fresh loads, which real inventory rarely does.",
        "Treat the 'low stock' claim as unreliable.",
    ),
    ("SCARCITY", "low_stock_claim"): (
        "A low-stock claim ('{evidence}') is used to create scarcity and cannot be verified from the page.",
        "Wait 24h and see whether the stock badge has changed.",
    ),
    ("SOCIAL_PROOF", "live_viewers"): (
        "Live-activity claim ('{evidence}') creates fear of missing out and is unverifiable.",
        "Ignore the other-shopper counters; they do not reflect product quality.",
    ),
    ("SOCIAL_PROOF", "recent_purchases"): (
        "Recent-purchase notice ('{evidence}') nudges you through peer pressure.",
        "Check independent reviews instead.",
    ),
    ("CONFIRM_SHAMING", "shaming_decline"): (
        "The decline option ('{evidence}') guilt-trips you into accepting.",
        "Choose the option that is best for you; the wording is designed to shame.",
    ),
    ("BASKET_SNEAKING", "prechecked_addon"): (
        "An add-on ('{evidence}') is pre-selected so you may pay for it unknowingly.",
        "Uncheck extras before checkout and review the cart total.",
    ),
    ("DRIP_PRICING", "hidden_fee"): (
        "Extra charges ('{evidence}') are shown in tiny or low-contrast text, hiding the true price.",
        "Check the final total at checkout before entering payment details.",
    ),
    ("INTERFACE_INTERFERENCE", "button_asymmetry"): (
        "The accept button is far more prominent than the decline option, steering your choice.",
        "Look for the small, muted option; it may be the one you want.",
    ),
    ("FALSE_URGENCY", "ml_text"): (
        "The text classifier flagged '{evidence}' (trigger words: {words}) as manipulative copy.",
        "Pause and verify the claim independently.",
    ),
}

DEFAULT = (
    "Suspicious pressure language detected: '{evidence}'.",
    "Take your time and compare before buying.",
)


def explain(category, trigger_type, **ctx):
    expl, advice = TEMPLATES.get((category, trigger_type), DEFAULT)
    ctx.setdefault("evidence", "")
    ctx.setdefault("before", "?")
    ctx.setdefault("after", "?")
    ctx.setdefault("words", "")
    return expl.format(**ctx), advice
