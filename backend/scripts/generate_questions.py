"""Draft customer questions for each topic, one AI call per topic. Review them before use.

The file it writes can be passed to probe_answers.py.

    uv run python scripts/generate_questions.py --language "Roman Urdu" --count 5 --topic deposit
"""

import argparse
import asyncio
import json
import re
from pathlib import Path

from _common import require_ai_key

from orion.config import get_settings
from orion.llm import FoundryLLM, generation_deployment
from orion.topics import load_topics

LANGUAGES = {
    "English": "Write in English.",
    "Roman Urdu": "Write ONLY in Roman Urdu: Urdu words in the Latin alphabet, as Pakistanis type on a phone.",
    "Urdu": "Write ONLY in Urdu script.",
}
PROMPT = """You write realistic questions that customers of {business} type into a support chat.
{language}
- Mix short questions (3 to 5 words) with longer ones (8 to 15 words), in casual everyday wording.
- Ask only about the topic you are given. Do not repeat a question.
- One question per line. No numbering, no translations, no explanations."""


def parse_questions(text: str) -> list[str]:
    lines = (re.sub(r"^\s*(?:\d{1,3}[.):]\s*|[-•*]\s+)", "", line).strip() for line in text.splitlines())
    return [line for line in lines if len(line) > 5]


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--topic", help="one topic only (default: all)")
    parser.add_argument("--language", choices=LANGUAGES, default="English")
    parser.add_argument("--count", type=int, default=5, help="questions per topic")
    parser.add_argument("--out", type=Path, default=Path("data/generated_questions.json"))
    args = parser.parse_args()
    s = get_settings()
    topics = load_topics(s.QUERY_ENGINE_FILE)
    if args.topic:
        if args.topic not in topics:
            raise SystemExit(f"Unknown topic {args.topic!r}. Topics: {', '.join(topics)}")
        topics = {args.topic: topics[args.topic]}
    require_ai_key()
    llm = FoundryLLM(s)
    system = PROMPT.format(business=s.BUSINESS_NAME, language=LANGUAGES[args.language])
    records = []
    for topic, description in topics.items():
        user = f"Write exactly {args.count} questions about: {topic}\n\n{description}"
        messages = [{"role": "system", "content": system}, {"role": "user", "content": user}]
        questions = parse_questions(await llm.chat(messages, generation_deployment(s)))[: args.count]
        records += [
            {"id": f"{topic}-{i}", "topic": topic, "language": args.language, "question": q}
            for i, q in enumerate(questions, 1)
        ]
        print(f"{topic}: {len(questions)} questions")
        args.out.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
