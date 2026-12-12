import pytest

from orion.verify import numbers_in, verify_answer


def test_numbers_are_normalised():
    assert numbers_in("Rs. 5,500 and ۱۵۰ and 12.50% and 3.0") == {"5500", "150", "12.5", "3"}


def test_list_markers_are_not_claims():
    assert numbers_in("1. Visit the shop\n2. Bring your CNIC") == set()


@pytest.mark.atc("ATC-14", "FR16.5, FR16.6")
def test_supported_and_unsupported():
    evidence = ["Late payment fee: Rs 150 per month after the 15th."]
    ok = verify_answer("A late fee of Rs 150 applies after the 15th.", evidence)
    assert ok.passed and ok.claims == ["15", "150"]
    bad = verify_answer("A late fee of Rs 200 applies after the 15th.", evidence)
    assert not bad.passed and bad.unsupported == ["200"]
    assert bad.as_dict()["labels"] == {"15": "supported", "200": "insufficient"}


def test_answer_without_numbers_passes():
    assert verify_answer("Hello! How can I help you today?", []).passed


@pytest.mark.atc("ATC-15", "FR16.5")
def test_prices_without_a_space_are_checked():
    for answer in ("Rs.200", "Rs200", "PKR200", "The fee is:\n200. Thank you"):
        assert verify_answer(answer, ["The fee is Rs. 150."]).unsupported == ["200"], answer
        assert verify_answer(answer, ["The fee is Rs 200."]).passed, answer
    assert verify_answer("Rs.99,000", ["PKR 99000"]).passed


@pytest.mark.atc("ATC-16", "FR16.5")
def test_every_part_of_a_dotted_date_is_checked():
    assert not verify_answer("Valid until 15.07.2027", ["Valid until 15.07.2026"]).passed
