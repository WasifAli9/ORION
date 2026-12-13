"""How well does the number check (verify.py) catch a wrong number? Offline, no AI calls.

From the stored knowledge base it takes sentences that contain numbers. Each sentence is checked
twice against 30 passages of the same topic (the real one plus 29 others, as in a chat turn):
once unchanged (must pass) and once with one number changed (must be caught). This gives a
confusion matrix and precision, recall, F1 and accuracy for "unsupported number" detection.
Writes eval/verify_results.json.

    uv run python scripts/verify_benchmark.py          # 300 sentences, seed 11
"""

import json
import random
import re
import sys
from collections import defaultdict
from pathlib import Path

from orion.config import get_settings
from orion.ingest import chunk_document, document_source, kb_files
from orion.verify import numbers_in, verify_answer

BACKEND = Path(__file__).resolve().parents[1]
SENTENCE = re.compile(r"[^.\n|]*\d[^.\n|]*")
MONEY = re.compile(r"\b(?:rs\.?|pkr|usd|percent)\b|%", re.I)


def change_one_number(sentence: str, rng: random.Random) -> str | None:
    """Replace one number with a nearby different value (a typical wrong fee, limit or date)."""
    spots = [m for m in re.finditer(r"\d[\d,]*(?:\.\d+)?", sentence) if any(c.isdigit() for c in m[0])]
    if not spots:
        return None
    m = rng.choice(spots)
    value = float(m[0].replace(",", ""))
    wrong = rng.choice([value + 1, value * 10, value + 500, max(value - 1, 0) + 0.5])
    text = f"{wrong:,.0f}" if "," in m[0] else (f"{wrong:g}")
    return None if text == m[0] else sentence[: m.start()] + text + sentence[m.end() :]


def main(n: int, seed: int) -> dict:
    s = get_settings()
    rng = random.Random(seed)
    by_topic: dict[str, list[str]] = defaultdict(list)
    for path, topic in kb_files(s.KB_DIR):
        title, _ = document_source(path, s.BUSINESS_NAME)
        by_topic[topic] += [c["text"] for c in chunk_document(path, "bench", title, s)]
    items = [
        (topic, i, sent.strip())
        for topic, chunks in by_topic.items()
        for i, chunk in enumerate(chunks)
        for sent in SENTENCE.findall(chunk)
        if 30 <= len(sent.strip()) <= 220 and numbers_in(sent)
    ]
    rng.shuffle(items)
    tp = fn = tn = fp = 0
    money = {"caught": 0, "missed": 0}
    misses = []
    for topic, i, sentence in items[:n]:
        chunks = by_topic[topic]
        others = [c for j, c in enumerate(chunks) if j != i]
        evidence = [chunks[i]] + rng.sample(others, min(29, len(others)))
        if verify_answer(sentence, evidence).passed:
            tn += 1
        else:
            fp += 1
        wrong = change_one_number(sentence, rng)
        if wrong is None:
            continue
        caught = not verify_answer(wrong, evidence).passed
        if caught:
            tp += 1
        else:
            fn += 1
            misses.append(wrong)
        if MONEY.search(sentence):
            money["caught" if caught else "missed"] += 1
    precision = tp / (tp + fp) if tp + fp else 0
    recall = tp / (tp + fn) if tp + fn else 0
    result = {
        "sentences": min(n, len(items)),
        "seed": seed,
        "confusion": {"true_positive": tp, "false_negative": fn, "true_negative": tn, "false_positive": fp},
        "precision": round(precision, 3),
        "recall": round(recall, 3),
        "f1": round(2 * precision * recall / (precision + recall), 3) if precision + recall else 0,
        "accuracy": round((tp + tn) / (tp + tn + fp + fn), 3),
        "money_and_percent_recall": round(money["caught"] / max(1, sum(money.values())), 3),
        "money_and_percent_sentences": sum(money.values()),
        "missed_examples": misses[:5],
    }
    (BACKEND / "eval" / "verify_results.json").write_text(json.dumps(result, indent=2, ensure_ascii=False))
    print(json.dumps({k: v for k, v in result.items() if k != "missed_examples"}, indent=2))
    return result


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 300, int(sys.argv[2]) if len(sys.argv) > 2 else 11)
