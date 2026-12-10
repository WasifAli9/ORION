"""Compare search by meaning only with meaning and words together, on the stored documents.

Part 1 searches only (one embedding call per question). Part 2 asks the real AI the two F007
questions three times in each mode. No answer cache is used.

    uv run python scripts/compare_search.py
"""

import asyncio
import re

from orion.config import get_settings
from orion.llm import FoundryLLM
from orion.pipeline import RAGPipeline
from orion.prompts import build_classification_prompt
from orion.retrieval import Retriever

# (question, topic, words the right passage's title or heading must contain)
SEARCH = [
    ("Freelancer FCY debit card daily limit", "consumer_banking", "freelancer"),
    ("Signature debit card annual fee", "consumer_banking", "signature"),
    ("UnionPay debit card charges", "consumer_banking", "unionpay"),
    ("Silver debit card features", "consumer_banking", "silver"),
    ("Woman debit card supplementary card fee", "women_banking", "woman"),
    ("Roshan Digital Account documents required", "digital", "roshan"),
    ("Mahana Munafa account profit rate", "deposit", "mahana"),
    ("locker facility charges", "al_habib_islamic_banking", "locker"),
    ("Remit debit card features", "consumer_banking", "remit"),
    ("Raast P2M transaction limit", "banking", "raast"),
]
CARDS = ["freelancer", "signature", "platinum", "gold", "silver", "unionpay", "woman", "remit", "classic"]


async def main():
    base = get_settings()
    for mode in ("dense", "hybrid"):
        s = base.model_copy(update={"SEARCH_MODE": mode})
        r = Retriever(settings=s)
        hits, firsts = 0, []
        for q, topic, word in SEARCH:
            found = await r.search(q, topic, 30)
            labels = [f"{p.title} {p.heading}".lower() for p in found]
            rank = next((i + 1 for i, label in enumerate(labels) if word in label), None)
            hits += bool(rank and rank <= 5)
            firsts.append(rank)
        print(f"{mode:6}: right passage in top 5 for {hits}/{len(SEARCH)}; rank of first right passage {firsts}")
    for mode in ("dense", "hybrid"):
        s = base.model_copy(update={"SEARCH_MODE": mode})
        p = RAGPipeline(FoundryLLM(s), Retriever(settings=s), build_classification_prompt, settings=s)
        counts, locker = [], []
        for _ in range(3):
            a = (await p.run("tell me about the debit cards", None, [])).answer.lower()
            counts.append(sum(c in a for c in CARDS))
            reply = await p.run("What is the annual locker fee?", None, [])
            locker.append(re.findall(r"rs\.?\s?[\d,]+|pkr\s?[\d,]+", reply.answer.lower())[:3])
        print(f"{mode:6}: cards named (of {len(CARDS)}) per try {counts}; locker fees quoted {locker}")


asyncio.run(main())
