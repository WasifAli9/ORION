"""Test search and answer writing separately, so a bad answer can be traced to one of them.

`retrieve` saves the passages found for each question. `generate` writes answers from those
saved passages, so prompt changes can be compared on exactly the same passages.
The question file is a JSON list of {"id", "question"} with an optional "topic".

    uv run python scripts/probe_answers.py retrieve questions.json passages.json
    uv run python scripts/probe_answers.py retrieve questions.json passages.json --classify
    uv run python scripts/probe_answers.py generate passages.json answers.json

Plain `retrieve` makes no AI calls: it searches the record's topic, or everything without one.
--limit (default 5) caps the number of questions, and so the cost.
"""

import argparse
import asyncio
import json
from dataclasses import asdict
from pathlib import Path

from _common import build_pipeline

from orion.citations import extract_source_ids
from orion.config import get_settings
from orion.pii import mask_pii
from orion.pipeline import RAGPipeline
from orion.retrieval import Passage, Retriever
from orion.verify import verify_answer

NO_SEARCH = {"agent_handover", "user_goodbye", "out_of_scope"}


async def retrieve(records: list[dict], classify: bool) -> list[dict]:
    s = get_settings()
    pipeline = build_pipeline() if classify else RAGPipeline(None, Retriever(settings=s), None, settings=s)
    results = []
    for r in records:
        question, topic = mask_pii(r["question"]), r.get("topic")
        chapters = await pipeline.classify(question, [], None) if classify else {topic: question} if topic else {}
        passages = [] if NO_SEARCH & set(chapters) else await pipeline.retrieve(chapters, question)
        results.append({**r, "question": question, "chapters": chapters, "passages": [asdict(p) for p in passages]})
        note = "" if not (classify and topic) or topic in chapters else f" (expected {topic})"
        print(f"{r['id']}: {len(passages)} passages, topics {list(chapters) or 'all'}{note}")
    return results


async def generate(records: list[dict]) -> list[dict]:
    pipeline = build_pipeline()
    results = []
    for r in records:
        passages = [Passage(**p) for p in r["passages"]]
        answer, ids = extract_source_ids(await pipeline.generate(r["question"], passages, []))
        cited = [passages[i - 1] for i in ids if 0 < i <= len(passages)]
        check = verify_answer(answer, [p.text for p in (cited or passages)])
        results.append(
            {"id": r["id"], "question": r["question"], "answer": answer, "sources": ids, "check": check.as_dict()}
        )
        print(f"{r['id']}: {len(answer.split())} words, sources {ids}, number check passed: {check.passed}")
    return results


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("step", choices=["retrieve", "generate"])
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--classify", action="store_true", help="retrieve: let the AI choose the topics")
    parser.add_argument("--limit", type=int, default=5)
    args = parser.parse_args()
    records = json.loads(args.input.read_text(encoding="utf-8"))[: args.limit]
    results = await (retrieve(records, args.classify) if args.step == "retrieve" else generate(records))
    args.output.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
