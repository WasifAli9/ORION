"""Markdown-aware chunking for the ORION knowledge base (SRS M8 FE-4: ~512 tokens, 50 overlap).

Ported from the Orion-3 prototype (src/llm/rag/chunking.py). Keeps markdown headers in
every chunk, chunks tables by rows with their header row repeated, applies token
overlap to normal text and drops chunks without real content.
"""

import re

import tiktoken
from pydantic import BaseModel


class ChunkingConfig(BaseModel):
    chunk_size: int = 512
    chunk_overlap: int = 50


class ChunkMetadata(BaseModel):
    document_id: str | None = None
    title: str | None = None
    page_number: int | None = None


class Chunk(BaseModel):
    text: str
    metadata: ChunkMetadata


class CustomChunker:
    """
    Markdown-aware chunking strategy that:
    - Preserves markdown headers in chunks
    - Handles tables with row-based chunking and overlap
    - Applies text overlap for non-table content
    - Deduplicates table headers
    """

    def __init__(self, encoding_name: str = "cl100k_base"):
        """
        Args:
            encoding_name: The tiktoken encoding to use (default: cl100k_base for GPT-4)
        """
        self._encoder = tiktoken.get_encoding(encoding_name)

    def _tokenizer(self, text: str) -> list[int]:
        """Tokenize text using tiktoken."""
        return self._encoder.encode(text)

    def chunk(
        self, text: str, chunking_config: ChunkingConfig, metadata: ChunkMetadata | None = None
    ) -> list[Chunk]:
        """
        Chunk text using markdown-aware strategy.

        Args:
            text: The text to chunk
            chunking_config: Configuration containing chunk_size, chunk_overlap, and custom params
            metadata: Optional metadata to attach to chunks

        Returns:
            List of Chunk objects
        """
        chunk_size = chunking_config.chunk_size
        chunk_overlap = chunking_config.chunk_overlap

        # Get custom params with defaults
        rows_per_chunk = 5
        row_overlap = 0
        # Minimum content tokens (excluding headers/structure) to consider a chunk valid
        min_content_tokens = 10

        return self._split_text(
            text=text,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            rows_per_chunk=rows_per_chunk,
            row_overlap=row_overlap,
            min_content_tokens=min_content_tokens,
            metadata=metadata,
        )

    def _split_text(
        self,
        text: str,
        chunk_size: int,
        chunk_overlap: int,
        rows_per_chunk: int,
        row_overlap: int,
        min_content_tokens: int,
        metadata: ChunkMetadata | None = None,
    ) -> list[Chunk]:
        """Split text into chunks with markdown-aware logic."""
        lines = text.split("\n")
        chunks = []
        # Use provided metadata or create default empty metadata
        chunk_metadata = metadata or ChunkMetadata()
        current_chunk = []
        current_tokens = 0
        headers = []
        table_headers = []
        in_table = False
        table_buffer = []  # Store only table rows (not headers)

        def get_headers():
            return "\n".join(headers) + "\n" if headers else ""

        def get_table_headers():
            return "\n".join(table_headers) + "\n" if table_headers else ""

        def normalize_table_line(line: str) -> str:
            if "|" not in line:
                return line

            # Detect separator rows (e.g., --- or :---:)
            if re.match(r"^\s*\|?\s*[:\-| ]+\|?\s*$", line):
                return ""  # Drop separator lines completely

            cells = line.split("|")
            normalized_cells = []
            for cell in cells:
                cell_content = cell.strip()
                if cell_content:
                    normalized_cells.append(cell_content)
                else:
                    normalized_cells.append("")
            return " | ".join(normalized_cells)

        def get_token_count(line: str) -> int:
            """Get token count for a line, with special handling for table lines."""
            if "|" in line:
                normalized_line = normalize_table_line(line)
                return len(self._tokenizer(normalized_line))
            return len(self._tokenizer(line))

        def process_complete_table():
            """Split the buffered table rows into row-based chunks with overlap."""
            nonlocal current_chunk, current_tokens
            if not table_buffer:
                return

            # Build table chunks respecting chunk_size limits
            current_table_chunk = []
            current_table_tokens = 0

            # Calculate header overhead (will be added to each chunk)
            header_text = get_headers().strip() if headers else ""
            table_header_text = get_table_headers().strip() if table_headers else ""
            header_tokens = len(self._tokenizer(header_text)) if header_text else 0
            table_header_tokens = (
                len(self._tokenizer(table_header_text)) if table_header_text else 0
            )
            overhead_tokens = header_tokens + table_header_tokens

            for idx, row in enumerate(table_buffer):
                row_tokens = len(self._tokenizer(row))

                # Check if adding this row would exceed chunk_size
                if current_table_chunk and (
                    current_table_tokens + row_tokens + overhead_tokens > chunk_size
                ):
                    # Finalize current table chunk
                    chunk_lines = []
                    if headers:
                        chunk_lines.append(header_text)
                    if table_headers:
                        chunk_lines.append(table_header_text)
                    chunk_lines.extend(current_table_chunk)

                    chunk_text = "\n".join(chunk_lines).strip()
                    # Only add if it has minimum content
                    if self._has_sufficient_content(
                        chunk_text, min_content_tokens, headers, table_headers
                    ):
                        chunks.append(Chunk(text=chunk_text, metadata=chunk_metadata))

                    # Start new chunk with overlap
                    if row_overlap > 0 and len(current_table_chunk) > row_overlap:
                        current_table_chunk = current_table_chunk[-row_overlap:]
                        current_table_tokens = sum(
                            len(self._tokenizer(r)) for r in current_table_chunk
                        )
                    else:
                        current_table_chunk = []
                        current_table_tokens = 0

                # Add row to current chunk
                current_table_chunk.append(row)
                current_table_tokens += row_tokens

            # Add final table chunk
            if current_table_chunk:
                chunk_lines = []
                if headers:
                    chunk_lines.append(header_text)
                if table_headers:
                    chunk_lines.append(table_header_text)
                chunk_lines.extend(current_table_chunk)

                chunk_text = "\n".join(chunk_lines).strip()
                # Only add if it has minimum content
                if self._has_sufficient_content(
                    chunk_text, min_content_tokens, headers, table_headers
                ):
                    chunks.append(Chunk(text=chunk_text, metadata=chunk_metadata))

            table_buffer.clear()

        for line in lines:
            line_tokens = get_token_count(line)

            # Handle headers
            if line.startswith("#"):
                level = len(line.split()[0])
                # Save old headers before updating
                old_headers = headers.copy()
                headers = headers[: level - 1] + [line.strip()]

                # Only finalize chunk if it has sufficient content
                if current_chunk:
                    chunk_text = self._format_chunk(current_chunk)
                    if self._has_sufficient_content(
                        chunk_text, min_content_tokens, old_headers, []
                    ):
                        chunks.append(Chunk(text=chunk_text, metadata=chunk_metadata))

                current_chunk = [get_headers()]
                current_tokens = len(self._tokenizer(get_headers()))
                continue

            # Table handling
            if "|" in line:
                normalized_line = normalize_table_line(line)

                if not in_table:  # Start of table
                    in_table = True
                    table_headers = [normalized_line]  # first row
                    continue

                if re.match(r"^[\s|:-]+$", line.strip()):  # separator row
                    table_headers.append(normalized_line)
                    continue

                # Collect table rows
                table_buffer.append(normalized_line)

            else:  # Not a table line
                if in_table:
                    # End of table - process the complete table
                    process_complete_table()
                    in_table = False
                    table_headers = []

                if current_tokens + line_tokens > chunk_size:
                    # Finalize current chunk if it has sufficient content
                    chunk_text = self._format_chunk(current_chunk)
                    if self._has_sufficient_content(chunk_text, min_content_tokens, headers, []):
                        chunks.append(Chunk(text=chunk_text, metadata=chunk_metadata))

                    current_chunk = [get_headers(), line]
                    current_tokens = len(self._tokenizer("\n".join(current_chunk)))
                else:
                    current_chunk.append(line)
                    current_tokens += line_tokens

        # Process any remaining table at the end
        if in_table:
            process_complete_table()

        # Finalize remaining text chunk if it has sufficient content
        if current_chunk:
            chunk_text = self._format_chunk(current_chunk)
            if self._has_sufficient_content(chunk_text, min_content_tokens, headers, []):
                chunks.append(Chunk(text=chunk_text, metadata=chunk_metadata))

        # Apply overlap first, then deduplicate
        overlapped_chunks = self._apply_overlap(chunks, chunk_overlap)

        # Deduplicate repeated table headers after overlap and re-validate content
        final_chunks = []
        for chunk in overlapped_chunks:
            deduped_chunk_text = self._dedup_headers(chunk.text)
            # Re-validate after overlap and deduplication (headers state is not preserved here)
            if self._has_sufficient_content(deduped_chunk_text, min_content_tokens, [], []):
                final_chunks.append(Chunk(text=deduped_chunk_text, metadata=chunk.metadata))

        return final_chunks

    def _format_chunk(self, chunk: list[str]) -> str:
        """Format chunk by joining lines and stripping whitespace."""
        return "\n".join(filter(bool, chunk)).strip()

    def _apply_overlap(self, chunks: list[Chunk], overlap_size: int) -> list[Chunk]:
        """Standard text overlap (not for table rows, handled separately)."""
        overlapped_chunks = []
        for i, chunk in enumerate(chunks):
            if i > 0:
                prev_chunk = chunks[i - 1]
                overlap_text, chunk_text = self._get_overlap(
                    prev_chunk.text, chunk.text, overlap_size
                )
                chunk_text = overlap_text + chunk_text
                overlapped_chunks.append(Chunk(text=chunk_text, metadata=chunk.metadata))
            else:
                overlapped_chunks.append(chunk)
        return overlapped_chunks

    def _get_overlap(
        self, prev_chunk: str, current_chunk: str, overlap_size: int
    ) -> tuple[str, str]:
        """Extract overlap text from previous chunk to prepend to current chunk."""
        prev_lines = prev_chunk.split("\n")
        overlap_text = []
        main_section = None
        table_headers = []

        # Extract main section header if present
        if prev_lines and prev_lines[0].startswith("#"):
            main_section = prev_lines[0]
            current_chunk = current_chunk.replace(main_section, "")
            prev_lines = prev_lines[1:]

        # Extract table headers if present
        in_table_header = False
        for i, line in enumerate(prev_lines):
            if "|" in line:
                if not in_table_header:
                    in_table_header = True
                    table_headers.append(line)
                elif re.match(r"^[\s|:-]+$", line.strip()):
                    table_headers.append(line)
                    break

        # Build overlap text - avoid adding table headers if current chunk already has them
        current_lines = current_chunk.split("\n")
        current_table_headers = []
        for line in current_lines:
            if "|" in line:
                current_table_headers.append(line)
                break

        # Only add table headers if current chunk doesn't already have them
        should_add_table_headers = not current_table_headers

        for line in reversed(prev_lines):
            if len(self._tokenizer("\n".join(overlap_text))) >= overlap_size:
                break
            # Skip lines already bigger than the whole overlap budget - a single
            # anomalous line (e.g. scraped junk) must not get copied wholesale
            # into the next chunk just for continuity.
            if len(self._tokenizer(line)) > overlap_size:
                continue
            if not line.startswith("#") and (
                "|" not in line or (line in table_headers and should_add_table_headers)
            ):
                overlap_text.insert(0, line)

        final_overlap = []
        if main_section:
            final_overlap.append(main_section)
        if table_headers and should_add_table_headers:
            final_overlap.extend(table_headers)
        if overlap_text:
            final_overlap.extend(overlap_text)

        return "\n".join(final_overlap) + "\n" if final_overlap else "", current_chunk

    def _dedup_headers(self, chunk: str) -> str:
        """Remove consecutive duplicate table header rows inside a chunk."""
        lines = chunk.split("\n")
        cleaned = []
        seen_headers = set()  # Track all seen headers in this chunk

        for line in lines:
            if "|" in line:
                # Normalize the line (strip, collapse multiple spaces/pipes)
                norm = " | ".join(cell.strip() for cell in line.split("|"))
                norm = re.sub(r"\s+", " ", norm).strip()

                # Only skip if we've seen this EXACT same header (same columns)
                if norm in seen_headers:
                    continue
                seen_headers.add(norm)

            cleaned.append(line)

        return "\n".join(cleaned).strip()

    def _has_sufficient_content(
        self, chunk_text: str, min_content_tokens: int, headers: list[str], table_headers: list[str]
    ) -> bool:
        """
        Validate that a chunk has sufficient actual content (not just structural elements).

        Args:
            chunk_text: The chunk to validate
            min_content_tokens: Minimum number of content tokens required
            headers: List of markdown headers in this chunk
            table_headers: List of table header rows in this chunk

        Returns:
            True if chunk has sufficient content, False otherwise
        """
        if not chunk_text or not chunk_text.strip():
            return False

        lines = chunk_text.split("\n")
        content_lines = []

        # Track structural elements to exclude
        header_lines = set(h.strip() for h in headers if h)
        table_header_set = set(th.strip() for th in table_headers if th)

        for line in lines:
            line_stripped = line.strip()

            # Skip empty lines
            if not line_stripped:
                continue

            # Skip markdown headers
            if line_stripped.startswith("#"):
                continue

            # Skip known table headers (exact match)
            if line_stripped in table_header_set:
                continue

            # Skip table separator rows
            if re.match(r"^[\s|:-]+$", line_stripped):
                continue

            # If it's a table row, check if it looks like a header/separator
            if "|" in line_stripped:
                # Normalize and check if it's all dashes/colons (separator patterns)
                cells = [cell.strip() for cell in line_stripped.split("|") if cell.strip()]
                if all(re.match(r"^[:\-]+$", cell) for cell in cells):
                    continue

                # Check if all cells are empty or very short (likely structural)
                if all(len(cell) <= 2 for cell in cells):
                    continue

            # This is actual content
            content_lines.append(line_stripped)

        # Calculate content tokens
        if not content_lines:
            return False

        content_text = "\n".join(content_lines)
        content_tokens = len(self._tokenizer(content_text))

        return content_tokens >= min_content_tokens

