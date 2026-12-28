"""Scam-word check for job posts (#63).

Every post already waits for an admin, so a match does not block anything: it adds a warning to the
admin queue so the reviewer looks harder. Phrases are matched case-insensitively on word boundaries,
in English and common Roman Urdu.
"""

import re

SCAM_PHRASES: tuple[str, ...] = (
    "registration fee",
    "registration charges",
    "processing fee",
    "security deposit",
    "security fee",
    "training fee",
    "joining fee",
    "application fee",
    "pay to apply",
    "pay before",
    "advance payment",
    "refundable deposit",
    "send money",
    "money transfer first",
    "western union",
    "gift card",
    "investment required",
    "earn from home daily",
    "guaranteed income",
    "no interview",
    "fees deposit",
    "fees jama",
    "paise jama",
    "raqam jama",
    "pehle payment",
)

_PATTERN = re.compile(
    r"\b(" + "|".join(re.escape(p) for p in SCAM_PHRASES) + r")\b", re.IGNORECASE
)


def scam_matches(*texts: str | None) -> list[str]:
    """Distinct scam phrases found in the given texts, in the order first seen."""
    found: list[str] = []
    for text in texts:
        for m in _PATTERN.finditer(text or ""):
            phrase = m.group(1).lower()
            if phrase not in found:
                found.append(phrase)
    return found


def scam_flag(*texts: str | None) -> str | None:
    words = scam_matches(*texts)
    if not words:
        return None
    return ("Possible scam words: " + ", ".join(words))[:300]
