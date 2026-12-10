"""Ask the real AI a few questions and time when the first checked line would reach the customer.

No answer cache is used, so every question makes both AI calls.

    uv run python scripts/probe_streaming.py "What is the profit rate?" "I want to open an account"
"""

import asyncio
import sys
import time

from orion.config import get_settings
from orion.llm import FoundryLLM
from orion.pipeline import RAGPipeline
from orion.prompts import build_classification_prompt
from orion.retrieval import Retriever


async def main(questions: list[str]) -> None:
    s = get_settings()
    pipeline = RAGPipeline(FoundryLLM(s), Retriever(settings=s), build_classification_prompt, settings=s)
    await pipeline.warm_up()
    for question in questions:
        start, shown = time.time(), []

        async def on_text(text: str, start=start, shown=shown) -> None:
            shown.append(time.time() - start)

        r = await pipeline.run(question, None, [], on_text=on_text)
        first = f"{shown[0]:.2f}" if shown else "-"
        print(f"{r.outcome:16} first line {first:>5} s  total {r.timings.get('TotalTime', 0):.2f} s  {question}")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:]))
