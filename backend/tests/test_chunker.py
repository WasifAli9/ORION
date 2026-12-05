"""Unit tests for CustomChunker (ported from Orion-3)."""

from orion.chunker import ChunkingConfig, ChunkMetadata, CustomChunker


def test_chunk_empty_string():
    """Test that chunking an empty string returns an empty list."""
    chunker = CustomChunker()
    config = ChunkingConfig(chunk_size=512, chunk_overlap=50)
    metadata = ChunkMetadata(title="test.md")

    result = chunker.chunk("", config, metadata)

    assert result == []

    assert isinstance(result, list)


def test_overlap_does_not_duplicate_oversized_line():
    """A single line far larger than chunk_size/overlap must not be copied whole into the next chunk."""
    chunker = CustomChunker()
    config = ChunkingConfig(chunk_size=50, chunk_overlap=20)
    big_line = "token " * 500
    text = (
        "# Header\n"
        "short filler line one\n"
        "short filler line two\n"
        f"{big_line}\n"
        "next section short line one\n"
        "next section short line two\n"
    )

    result = chunker.chunk(text, config)

    chunks_with_big_line = [c for c in result if big_line.strip() in c.text]
    assert len(chunks_with_big_line) == 1
