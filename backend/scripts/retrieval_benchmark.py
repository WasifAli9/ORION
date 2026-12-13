"""Retrieval benchmark: Hit@K, MRR and Precision@5 for search by meaning (dense) and by meaning and
words together (hybrid), on questions taken from the FAQ sections of the stored documents.

Each question is a FAQ question found in exactly one document; that document is the right answer.
The search runs inside the document's own topic, as it does after AI call 1 picks the topic. One
embedding call per question and mode (Azure, costs a little). Writes eval/retrieval_results.json.

    uv run python scripts/retrieval_benchmark.py            # 60 questions, seed 7
    uv run python scripts/retrieval_benchmark.py 100 3      # 100 questions, seed 3
"""

import asyncio
import json
import random
import re
import statistics
import sys
import time
from collections import Counter
from pathlib import Path

from orion.config import get_settings
from orion.ingest import document_source, kb_files
from orion.retrieval import Retriever

BACKEND = Path(__file__).resolve().parents[1]
QUESTION = re.compile(r"^\W*(?:q\s*[:.)*]+\s*)?(.{20,140}\?)\s*\**$", re.I)
NAMED = re.compile(r"\b(?:[A-Z][a-z]+|[A-Z]{2,})\b")


def faq_questions(settings) -> list[dict]:
    """Questions that name something (a capitalised word after the first) and occur in one file only."""
    found: dict[str, list[tuple[str, str]]] = {}
    for path, topic in kb_files(settings.KB_DIR):
        if path.suffix.lower() != ".md":
            continue
        title, _ = document_source(path, settings.BUSINESS_NAME)
        for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            m = QUESTION.match(line.strip())
            if not m:
                continue
            q = m[1].strip(" *")
            if len(q.split()) >= 6 and NAMED.search(q.split(" ", 1)[1]):
                found.setdefault(q, []).append((topic, title))
    return [
        {"question": q, "topic": hits[0][0], "title": hits[0][1]}
        for q, hits in found.items()
        if len({h[1] for h in hits}) == 1
    ]


def sample(items: list[dict], n: int, seed: int, per_document: int = 3) -> list[dict]:
    random.Random(seed).shuffle(items)
    used, out = Counter(), []
    for item in items:
        if used[item["title"]] < per_document:
            out.append(item)
            used[item["title"]] += 1
        if len(out) == n:
            break
    return out


async def run(n: int, seed: int) -> dict:
    base = get_settings()
    questions = sample(faq_questions(base), n, seed)
    titles = {q["title"] for q in questions}
    results = {"questions": len(questions), "seed": seed, "documents": len(titles), "modes": {}}
    for mode in ("dense", "hybrid"):
        retriever = Retriever(settings=base.model_copy(update={"SEARCH_MODE": mode}))
        ranks, precision, times = [], [], []
        for q in questions:
            t = time.perf_counter()
            passages = await retriever.search(q["question"], q["topic"], 30)
            times.append(time.perf_counter() - t)
            right = [p.title == q["title"] for p in passages]
            ranks.append(next((i + 1 for i, ok in enumerate(right) if ok), None))
            precision.append(sum(right[:5]) / 5)
        times.sort()

        def hit(k: int, ranks=ranks) -> float:
            return round(sum(1 for r in ranks if r and r <= k) / len(ranks), 3)

        results["modes"][mode] = {
            "hit@1": hit(1),
            "hit@3": hit(3),
            "hit@5": hit(5),
            "hit@30": hit(30),
            "mrr@30": round(statistics.mean(1 / r if r else 0 for r in ranks), 3),
            "precision@5": round(statistics.mean(precision), 3),
            "latency_p50_s": round(times[len(times) // 2], 3),
            "latency_p95_s": round(times[min(len(times) - 1, int(len(times) * 0.95))], 3),
        }
        print(mode, results["modes"][mode])
    results["sample"] = questions[:10]
    (BACKEND / "eval" / "retrieval_results.json").write_text(json.dumps(results, indent=2, ensure_ascii=False))
    return results


if __name__ == "__main__":
    asyncio.run(run(int(sys.argv[1]) if len(sys.argv) > 1 else 60, int(sys.argv[2]) if len(sys.argv) > 2 else 7))
