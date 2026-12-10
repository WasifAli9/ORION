"""Chat with ORION in the terminal and see what happened on each turn.

Runs the real pipeline directly, so the server does not have to be running. Each run also
writes a debug CSV (one row per turn, private data masked) with the expanded searches, the
document ids and the passages the answer was written from.

    uv run python scripts/chat_cli.py
    uv run python scripts/chat_cli.py --conversation-id my-test --log-dir ./my-logs
    uv run python scripts/chat_cli.py --no-log
    uv run python scripts/chat_cli.py --separate < questions.txt    # each line is a new chat
"""

import argparse
import asyncio
import csv
import uuid
from datetime import datetime
from pathlib import Path

from _common import build_pipeline

COLUMNS = [
    "timestamp", "turn", "query", "outcome", "trigger", "seconds",
    "chapters", "document_ids", "sources", "context", "answer",
]  # fmt: skip


def flat(value) -> str:
    return " ".join(str(value).split())


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--conversation-id", help="default: a random one per run")
    parser.add_argument("--log-dir", default="logs", help="folder for the debug CSV (default: logs)")
    parser.add_argument("--no-log", action="store_true", help="do not write the debug CSV")
    parser.add_argument("--separate", action="store_true", help="forget the conversation after every question")
    args = parser.parse_args()

    conversation_id = args.conversation_id or f"cli-{uuid.uuid4().hex[:12]}"
    pipeline = build_pipeline()
    await pipeline.warm_up()

    # Keep each turn's passages for the debug block; the pipeline itself does not return them.
    passages: list = []
    retrieve = pipeline.retrieve

    async def keep_passages(*a):
        passages[:] = await retrieve(*a)
        return passages

    pipeline.retrieve = keep_passages

    print(f"ORION CLI  ·  conversation: {conversation_id}")
    print("(type 'exit' or press Ctrl-C to quit)\n")
    handle = writer = None
    if not args.no_log:
        path = Path(args.log_dir) / f"{datetime.now():%Y%m%d-%H%M%S}_{conversation_id}.csv"
        path.parent.mkdir(parents=True, exist_ok=True)
        handle = path.open("w", newline="", encoding="utf-8")
        writer = csv.DictWriter(handle, COLUMNS)
        writer.writeheader()
        print(f"Logging turns to {path}\n")

    history: list[dict] = []
    unresolved = turn = 0
    try:
        while True:
            try:
                query = input("you > ").strip()
            except (EOFError, KeyboardInterrupt):
                print("\nbye")
                break
            if query.lower() in {"exit", "quit"}:
                print("bye")
                break
            if not query:
                continue
            passages.clear()
            last = history[-1]["content"] if history else None
            try:
                r = await pipeline.run(query, conversation_id, history, last, unresolved)
            except Exception as exc:
                print(f"  [error] {type(exc).__name__}: {exc}\n")
                continue
            turn += 1
            seconds = round(r.timings.get("TotalTime", 0), 1)
            doc_ids = list(dict.fromkeys(p.document_id for p in passages if p.document_id))
            sources = "; ".join(f"{x['title']} / {x['section']}" for x in r.sources)

            print("  ── debug ─────────────────────────────────────────────")
            print(f"  raw query      : {r.masked_query}")
            print(f"  outcome        : {r.outcome} {r.escalation_trigger or ''}({seconds}s)")
            for i, (topic, search) in enumerate(r.chapters.items(), 1):
                print(f"  chapter {i}      : {topic}")
                print(f"    expanded     : {flat(search) or '(none)'}")
            if not r.chapters:
                print("  chapter        : (none)")
            print(f"  passages       : {len(passages)}")
            print(f"  document_ids   : {'; '.join(doc_ids) or '(none)'}")
            print(f"  sources        : {sources or '(none)'}")
            print("  ──────────────────────────────────────────────────────")
            print(f"bot > {r.answer or '[handed to a human]'}\n")

            if writer:
                writer.writerow(
                    {
                        "timestamp": datetime.now().isoformat(timespec="seconds"),
                        "turn": turn,
                        "query": flat(r.masked_query),
                        "outcome": r.outcome,
                        "trigger": r.escalation_trigger,
                        "seconds": seconds,
                        "chapters": " | ".join(f"{t} -> {flat(s)}" for t, s in r.chapters.items()),
                        "document_ids": "; ".join(doc_ids),
                        "sources": sources,
                        "context": flat(" || ".join(p.text for p in passages)),
                        "answer": flat(r.answer),
                    }
                )
                handle.flush()

            if args.separate or r.outcome == "escalate":
                history, unresolved = [], 0
                continue
            unresolved = unresolved + 1 if r.outcome == "cannot_confirm" else 0
            history += [{"role": "user", "content": r.masked_query}, {"role": "assistant", "content": r.answer}]
    finally:
        if handle:
            handle.close()


if __name__ == "__main__":
    asyncio.run(main())
