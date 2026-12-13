"""Decision-table tests for the escalation rule BR-05 (SRS Table 2.6), one case per rule column.

C1 explicit request · C2 verification failed after the retry · C4 unresolved streak at the limit ·
sensitive topic (ORION addition). The first matching rule decides the action and the case priority."""

import pytest

from orion.cases import priority_for
from orion.escalation import escalation_trigger

OFFER = "I can't confirm that from our documents. Would you like me to connect you to a human agent?"

# rule, customer text, last agent message, unresolved count, limit, expected trigger, expected priority
TABLE = [
    ("R1 explicit request (English)", "I want to talk to a human agent please", None, 0, 2, "explicit_request", "high"),
    ("R1 explicit request (Roman Urdu)", "mujhe agent se baat karni hai", None, 0, 2, "explicit_request", "high"),
    ("R1 explicit request (Urdu)", "مجھے انسان سے بات کرنی ہے", None, 0, 2, "explicit_request", "high"),
    ("R1 yes after an offer", "yes please", OFFER, 0, 2, "explicit_request", "high"),
    ("R1 overrides the streak", "connect me to an operator", None, 5, 2, "explicit_request", "high"),
    ("sensitive topic", "Someone made an unauthorized transaction on my card", None, 0, 2, "sensitive_topic", "normal"),
    ("R4 unresolved streak at limit", "and what about the other one", None, 2, 2, "unresolved_turns", "normal"),
    ("R4 streak one below the limit", "and what about the other one", None, 1, 2, None, None),
    ("R4 limit raised to 3", "and what about the other one", None, 2, 3, None, None),
    ("R6 ordinary question", "What is the fee for a cheque book?", None, 0, 2, None, None),
    ("R6 'yes' with no offer", "yes", "The annual fee is PKR 4,500.", 0, 2, None, None),
]


@pytest.mark.atc("ATC-27", "BR-05, FR17.1")
@pytest.mark.parametrize("rule, text, last, count, limit, trigger, priority", TABLE, ids=[row[0] for row in TABLE])
def test_escalation_decision_table(rule, text, last, count, limit, trigger, priority):
    found = escalation_trigger(text, last, count, limit)
    assert found == trigger
    if trigger:
        assert priority_for(found) == priority


@pytest.mark.atc("ATC-27", "BR-05, BR-07")
def test_r2_verification_failure_has_medium_priority():
    assert priority_for("verification_failed") == "medium"
