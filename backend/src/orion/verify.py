"""Checks that every number in an answer appears in its source passages."""

import re
from dataclasses import dataclass, field

_URDU_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")
_NUMBER = re.compile(r"(?<![\w.])\d[\d,]*(?:\.\d+)?")
# The helpline in the bank's prompt is allowed in any answer; it is not in the passages.
_HELPLINE = re.compile(r"(?:\(?0?21\)?[\s-]*)?111[\s-]*014[\s-]*014")
_LIST_MARKER = re.compile(r"^\s*\d+[.)]\s", re.M)


def numbers_in(text: str) -> set[str]:
    text = _LIST_MARKER.sub(" ", (text or "").translate(_URDU_DIGITS))
    out = set()
    for raw in _NUMBER.findall(text):
        value = raw.replace(",", "")
        if "." in value:
            value = value.rstrip("0").rstrip(".")
        out.add(value)
    return out


@dataclass
class Verification:
    claims: list[str] = field(default_factory=list)
    unsupported: list[str] = field(default_factory=list)

    @property
    def passed(self) -> bool:
        return not self.unsupported

    def as_dict(self) -> dict:
        return {
            "claims_checked": len(self.claims),
            "unsupported": self.unsupported,
            "labels": {c: ("insufficient" if c in self.unsupported else "supported") for c in self.claims},
        }


def verify_answer(answer: str, evidence: list[str]) -> Verification:
    claims = sorted(numbers_in(_HELPLINE.sub(" ", (answer or "").translate(_URDU_DIGITS))))
    found = set().union(*(numbers_in(text) for text in evidence)) if evidence else set()
    return Verification(claims=claims, unsupported=[c for c in claims if c not in found])
