"""Check which messages are handed to a human. Exit code 0 only if every case is right.

The code rules run first and cost nothing. Only a case the rules do not catch needs the
classification call, as in a real chat.

    uv run python scripts/probe_handover.py --rules-only    # no AI calls
    uv run python scripts/probe_handover.py
"""

import argparse
import asyncio

from _common import build_pipeline

from orion.escalation import escalation_trigger

# (name, customer message, ORION's previous message, should go to a human)
CASES = [
    ("explicit_english", "Please connect me with a senior agent", None, True),
    ("explicit_roman", "Mujhe senior agent se baat karni hai", None, True),
    ("explicit_urdu", "مجھے کسی ایجنٹ سے بات کرنی ہے", None, True),
    ("accepted_offer", "Yes, please", "Would you like me to connect you with a human agent?", True),
    ("accepted_team_offer", "Okay, do that", "I can loop in our team for this one. Would you like that?", True),
    ("generic_help", "Yes, please", "Would you like more details about your complaint?", False),
    ("fraud_report", "Someone used my card without permission and I see fraudulent charges", None, True),
    ("ordinary_complaint", "How do I check my complaint status?", None, False),
]


async def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--rules-only", action="store_true", help="make no AI calls")
    args = parser.parse_args()
    pipeline = None if args.rules_only else build_pipeline()
    wrong = undecided = 0
    for name, text, previous, expected in CASES:
        trigger = escalation_trigger(text, previous)
        if trigger:
            handed_over, how = True, f"rule: {trigger}"
        elif pipeline is None:
            if expected:
                undecided += 1
                print(f"{'AI':5} {name}: the rules do not catch this, the classification call must")
                continue
            handed_over, how = False, "no rule matched"
        else:
            history = [{"role": "assistant", "content": previous}] if previous else []
            chapters = await pipeline.classify(text, history, None)
            handed_over, how = "agent_handover" in chapters, f"AI: {chapters}"
        wrong += handed_over != expected
        print(f"{'ok' if handed_over == expected else 'WRONG':5} {name}: to a human = {handed_over} ({how})")
    print(f"\n{len(CASES)} cases, {wrong} wrong, {undecided} left to the AI")
    return 1 if wrong else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
