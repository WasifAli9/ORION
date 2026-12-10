"""Speed and outcomes of the replies saved in PostgreSQL: P50, P90, P95 per step. No AI calls.

uv run python scripts/latency_report.py
"""

from collections import Counter, defaultdict

from sqlalchemy.orm import Session

from orion.db import Message, get_engine

ANSWERED = ("verified", "retried_verified", "cannot_confirm")


def pct(values: list[float], fraction: float) -> float:
    values = sorted(values)
    return round(values[min(len(values) - 1, round(fraction * (len(values) - 1)))], 2)


def main() -> None:
    with Session(get_engine()) as db:
        replies = db.query(Message).filter(Message.role == "agent").all()
    if not replies:
        raise SystemExit("No saved replies yet.")
    days = sorted(m.created_at for m in replies)
    print(f"{len(replies)} replies, {days[0]:%Y-%m-%d} to {days[-1]:%Y-%m-%d}")
    print("Outcomes:", dict(Counter(m.outcome for m in replies)))
    print("Models:", dict(Counter(m.model for m in replies)))
    steps = defaultdict(list)
    for m in replies:
        if m.outcome in ANSWERED and isinstance(m.timings, dict):
            for name, seconds in m.timings.items():
                if isinstance(seconds, (int, float)):
                    steps[name].append(seconds)
    print(f"\n{'Step':<22}{'n':>4}{'P50':>8}{'P90':>8}{'P95':>8}{'max':>8}  (seconds, answered questions only)")
    for name in sorted(steps, key=lambda n: (n != "TotalTime", n)):
        v = steps[name]
        print(f"{name:<22}{len(v):>4}{pct(v, 0.5):>8}{pct(v, 0.9):>8}{pct(v, 0.95):>8}{round(max(v), 2):>8}")


if __name__ == "__main__":
    main()
