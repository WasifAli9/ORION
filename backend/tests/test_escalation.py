import pytest

from orion.escalation import escalation_trigger


@pytest.mark.atc("ATC-25", "FR17.1, BR-05")
def test_explicit_requests_escalate():
    for text in (
        "I want to talk to a person",
        "connect me with an agent please",
        "human agent chahiye",
        "agent se baat karni hai",
        "operator",
        "مجھے کسی انسان سے بات کرنی ہے",
    ):
        assert escalation_trigger(text) == "explicit_request", text


def test_yes_after_offer_escalates():
    offer = "I can't confirm that. Would you like me to connect you with a human agent?"
    assert escalation_trigger("yes please", last_agent_message=offer) == "explicit_request"
    assert escalation_trigger("yes please", last_agent_message="Anything else?") is None


def test_yes_after_an_unanswered_question_escalates_in_any_wording():
    offer = "معذرت، کیا میں آپ کو رابطہ مرکز (021) 111 014 014 سے ملا دوں؟"
    assert escalation_trigger("جی", last_agent_message=offer, unresolved_count=1) == "explicit_request"
    assert escalation_trigger("جی", last_agent_message=offer) is None


def test_sensitive_topics_escalate():
    assert escalation_trigger("someone made an unauthorized payment from my account") == "sensitive_topic"
    assert escalation_trigger("mere sath fraud hua hai") == "sensitive_topic"


def test_unresolved_turns_escalate_at_limit():
    assert escalation_trigger("what about the router?", unresolved_count=1) is None
    assert escalation_trigger("what about the router?", unresolved_count=2) == "unresolved_turns"
    assert escalation_trigger("what about the router?", unresolved_count=1, unresolved_limit=1) == "unresolved_turns"


def test_ordinary_questions_do_not_escalate():
    for text in (
        "What is the late fee?",
        "Fibre 50 package ki price kitni hai?",
        "Is there a student discount?",
        "who is the person in charge of billing policy?",
    ):
        assert escalation_trigger(text) is None, text
