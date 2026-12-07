"""Write a short description of each topic from its file names and headings, one AI call per topic.

The classification call picks topics by these descriptions. The result goes to a separate file
to review by hand; the query-engine file is not changed.

    uv run python scripts/generate_descriptions.py --tree-only --topic deposit    # no AI call
    uv run python scripts/generate_descriptions.py --topic deposit
"""

import argparse
import asyncio
import json
from pathlib import Path

from _common import require_ai_key

from orion.config import get_settings
from orion.ingest import kb_files, read_pages
from orion.llm import FoundryLLM, generation_deployment

PROMPT = """You write summaries of knowledge base folders.
You receive the files of one folder with their headings (# = level 1, ## = level 2).
Write one short paragraph naming the main themes, products and services the folder covers.
Output only the summary text."""


def folder_tree(kb_dir: str, topic: str) -> str:
    lines = []
    for path, name in kb_files(kb_dir):
        if name == topic:
            lines.append(str(path.relative_to(kb_dir)))
            lines += [f"  {x.strip()}" for _, text in read_pages(path) for x in text.splitlines() if x.startswith("#")]
    return "\n".join(lines)


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--topic", help="one topic only (default: all)")
    parser.add_argument("--tree-only", action="store_true", help="print what the AI would receive, and stop")
    parser.add_argument("--out", type=Path, default=Path("data/topic_descriptions.json"))
    args = parser.parse_args()
    s = get_settings()
    topics = sorted({topic for _, topic in kb_files(s.KB_DIR)})
    if args.topic:
        if args.topic not in topics:
            raise SystemExit(f"Unknown topic {args.topic!r}. Topics: {', '.join(topics)}")
        topics = [args.topic]
    if not args.tree_only:
        require_ai_key()
    llm = FoundryLLM(s)
    results = {}
    for topic in topics:
        tree = folder_tree(s.KB_DIR, topic)
        if args.tree_only:
            print(f"=== {topic} ({len(tree)} characters)\n{tree}\n")
            continue
        messages = [{"role": "system", "content": PROMPT}, {"role": "user", "content": f"Folder: {topic}\n\n{tree}"}]
        results[topic] = (await llm.chat(messages, generation_deployment(s))).strip()
        print(f"{topic}: {results[topic] or 'EMPTY ANSWER'}\n")
        args.out.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
