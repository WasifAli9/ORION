"""Count and inspect chunks for a file or folder, with no embedding and no Qdrant.

Uses ORION's own chunking step (orion.ingest.chunk_document), so the counts match a real
ingestion. Makes no network calls.

    uv run python scripts/check_chunks.py data/bahl_kb
    uv run python scripts/check_chunks.py data/bahl_kb/schedule_of_charges/soc.md --preview 3
    uv run python scripts/check_chunks.py data/bahl_kb --chunk-size 512 --chunk-overlap 50
"""

import argparse
from pathlib import Path

import tiktoken

from orion.config import get_settings
from orion.ingest import ALLOWED_TYPES, chunk_document


def report_file(path: Path, settings, encoder, preview: int) -> None:
    chunks = chunk_document(path, "check", path.stem, settings)
    tokens = [len(encoder.encode(c["text"])) for c in chunks]
    print(f"File:          {path}")
    print(f"Size:          {path.stat().st_size} bytes")
    print(f"Config:        chunk_size={settings.CHUNK_SIZE}, chunk_overlap={settings.CHUNK_OVERLAP}")
    print(f"TOTAL CHUNKS:  {len(chunks)}")
    if tokens:
        over = sum(1 for t in tokens if t > settings.CHUNK_SIZE)
        print(f"Chunk tokens:  min={min(tokens)} max={max(tokens)} avg={sum(tokens) / len(tokens):.1f}")
        print(f"Over {settings.CHUNK_SIZE} tokens: {over}")
    for i, chunk in enumerate(chunks[:preview]):
        text = chunk["text"].strip().replace("\n", " ")
        page = f", page {chunk['page_number']}" if chunk["page_number"] else ""
        print(f"\n--- chunk {i} ({tokens[i]} tokens{page}, heading: {chunk['heading']}) ---\n{text[:200]}")


def report_directory(directory: Path, settings) -> None:
    files = sorted(p for p in directory.rglob("*") if p.is_file() and p.suffix.lower() in ALLOWED_TYPES)
    print(f"Processing {len(files)} files in {directory}\n")
    stats = []
    for path in files:
        try:
            stats.append((str(path.relative_to(directory)), len(chunk_document(path, "check", path.stem, settings))))
        except Exception as exc:
            print(f"Error processing {path}: {exc}")
    total = sum(n for _, n in stats)
    print(f"Chunking results (chunk_size={settings.CHUNK_SIZE}, chunk_overlap={settings.CHUNK_OVERLAP})")
    print("\nTop 10 files by chunk count:")
    for name, count in sorted(stats, key=lambda x: -x[1])[:10]:
        print(f"  {name:60} {count:4} chunks")
    print(f"\nTotal files:  {len(stats)}\nTotal chunks: {total}")
    if stats:
        print(f"Average per file: {total / len(stats):.2f}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("path", type=Path, help="PDF/Markdown file or folder")
    parser.add_argument("--chunk-size", type=int)
    parser.add_argument("--chunk-overlap", type=int)
    parser.add_argument("--preview", type=int, default=0, metavar="N", help="for one file, print the first N chunks")
    args = parser.parse_args()
    if not args.path.exists():
        raise SystemExit(f"Path not found: {args.path}")
    settings = get_settings().model_copy(
        update={k: v for k, v in (("CHUNK_SIZE", args.chunk_size), ("CHUNK_OVERLAP", args.chunk_overlap)) if v}
    )
    if args.path.is_dir():
        report_directory(args.path, settings)
    else:
        report_file(args.path, settings, tiktoken.get_encoding("cl100k_base"), args.preview)


if __name__ == "__main__":
    main()
