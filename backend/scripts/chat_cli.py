"""Chat with ORION in the terminal and see what happened on each turn.

Runs the real pipeline directly, so the server does not have to be running. Each run also
writes a CSV to logs/ with private data masked.

    uv run python scripts/chat_cli.py
    uv run python scripts/chat_cli.py --separate < questions.txt    # each line is a new chat
"""

import argparse
import asyncio
import csv
from datetime import datetime
from pathlib import Path

from _common import build_pipeline

COLUMNS = ["time", "question", "outcome", "trigger", "topics", "sources", "seconds", "answer"]


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--separate", action="store_true", help="forget the conversation after every question")
    args = parser.parse_args()
    pipeline = build_pipeline()
    await pipeline.warm_up()
    log = Path("logs") / f"chat-{datetime.now():%Y%m%d-%H%M%S}.csv"
    log.parent.mkdir(exist_ok=True)
    print(f"Log: {log}. Type 'exit' to stop.\n")
    history: list[dict] = []
    unresolved = 0
    with log.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, COLUMNS)
        writer.writeheader()
        while True:
            try:
                question = input("you > ").strip()
            except (EOFError, KeyboardInterrupt):
                break
            if question.lower() in {"exit", "quit"}:
                break
            if not question:
                continue
            last = history[-1]["content"] if history else None
            try:
                r = await pipeline.run(question, None, history, last, unresolved)
            except Exception as exc:
                print(f"  error: {type(exc).__name__}: {exc}\n")
                continue
            sources = "; ".join(f"{x['title']} / {x['section']}" for x in r.sources)
            topics = " | ".join(f"{topic}: {search}" for topic, search in r.chapters.items())
            seconds = round(r.timings["TotalTime"], 1)
            print(f"  outcome: {r.outcome} {r.escalation_trigger or ''} ({seconds}s)\n  topics:  {topics or 'none'}")
            print(f"  sources: {sources or 'none'}\norion > {r.answer or '[handed to a human]'}\n")
            writer.writerow(
                {
                    "time": datetime.now().isoformat(timespec="seconds"),
                    "question": r.masked_query,
                    "outcome": r.outcome,
                    "trigger": r.escalation_trigger,
                    "topics": topics,
                    "sources": sources,
                    "seconds": seconds,
                    "answer": r.answer,
                }
            )
            handle.flush()
            if args.separate or r.outcome == "escalate":
                history, unresolved = [], 0
                continue
            unresolved = unresolved + 1 if r.outcome == "cannot_confirm" else 0
            history += [{"role": "user", "content": r.masked_query}, {"role": "assistant", "content": r.answer}]


if __name__ == "__main__":
    asyncio.run(main())
