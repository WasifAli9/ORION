"""Loading a knowledge-base folder into an in-memory Qdrant, with fake embeddings."""

import asyncio
from types import SimpleNamespace

import httpx
import numpy as np
import pytest
from openai import APIConnectionError
from qdrant_client import AsyncQdrantClient
from qdrant_client.http.exceptions import ResponseHandlingException

from orion import ingest
from orion.config import Settings

S = Settings(_env_file=None)


def page(last_word):
    return f"# Product\nThe bank offers this product to every customer in all of its branches: {last_word}"


class FakeEmbedder:
    def __init__(self):
        self.texts = []

    async def embed(self, texts):
        self.texts += texts
        return [[1.0, 0.0] for _ in texts]


class FakeSparse:
    def embed(self, texts, batch_size):
        return [SimpleNamespace(indices=np.array([1]), values=np.array([1.0])) for _ in texts]


@pytest.fixture
def embedder(monkeypatch):
    monkeypatch.setattr(ingest, "sparse_model", lambda name: FakeSparse())
    return FakeEmbedder()


@pytest.fixture
def kb(tmp_path):
    for name, word in (("deposit/a.md", "Savings"), ("deposit/b.md", "Current"), ("cards/c.md", "Visa")):
        path = tmp_path / name
        path.parent.mkdir(exist_ok=True)
        path.write_text(page(word))
    return tmp_path


async def load(client, embedder, kb, topics=None):
    return await ingest.ingest_directory(client, embedder, kb, topics, S)


async def stored(client):
    words = []
    for collection in (await client.get_collections()).collections:
        points, _ = await client.scroll(collection.name, limit=100)
        words += [p.payload["text"].split()[-1] for p in points]
    return sorted(words)


def test_second_run_adds_and_embeds_nothing(kb, embedder):
    async def go():
        client = AsyncQdrantClient(":memory:")
        assert await load(client, embedder, kb) == []
        assert await load(client, embedder, kb) == []
        assert await stored(client) == ["Current", "Savings", "Visa"]
        assert len(embedder.texts) == 3

    asyncio.run(go())


@pytest.mark.atc("ATC-38", "FR18.2")
def test_changed_and_deleted_files_replace_their_old_chunks(kb, embedder):
    async def go():
        client = AsyncQdrantClient(":memory:")
        (kb / "deposit/a.md").write_text(
            "# A\n" + "\n\n".join(f"Paragraph {i} describes old account rules. " * 5 for i in range(60))
        )
        await load(client, embedder, kb)
        assert len(await stored(client)) > 3
        (kb / "deposit/a.md").write_text(page("New"))
        (kb / "deposit/b.md").unlink()
        await load(client, embedder, kb)
        assert await stored(client) == ["New", "Visa"]

    asyncio.run(go())


def test_chunks_from_the_old_loader_are_removed_only_in_the_loaded_topic(kb, embedder):
    async def go():
        client = AsyncQdrantClient(":memory:")
        for name, topic in (("deposit/a.md", "deposit"), ("cards/c.md", "cards")):
            await ingest.ingest_file(client, embedder, kb / name, topic, settings=S)
        await load(client, embedder, kb, ["deposit"])
        assert await stored(client) == ["Current", "Savings", "Visa"]

    asyncio.run(go())


def test_a_bad_file_is_reported_and_the_rest_is_loaded(kb, embedder):
    async def go():
        client = AsyncQdrantClient(":memory:")
        (kb / "deposit/a.md").write_text("")
        assert await load(client, embedder, kb) == ["deposit/a.md"]
        assert await stored(client) == ["Current", "Visa"]

    asyncio.run(go())


def test_a_lost_database_stops_the_run(kb, embedder, monkeypatch):
    async def down(*args, **kw):
        raise ResponseHandlingException(ConnectionError("down"))

    monkeypatch.setattr(AsyncQdrantClient, "upsert", down)
    with pytest.raises(ResponseHandlingException):
        asyncio.run(load(AsyncQdrantClient(":memory:"), embedder, kb))


def test_source_details_come_from_the_document(tmp_path):
    path = tmp_path / "e-statement.md"
    path.write_text(
        "# **E-Statement**\nSource: https://bank.example/e-statement 06 May 2026\n"
        "## Fees\n### Local\nThe local statement costs Rs 100 for each copy that the customer asks for."
    )
    title, url = ingest.document_source(path, "My Bank")
    assert (title, url) == ("E-Statement", "https://bank.example/e-statement")
    assert ingest.document_source(tmp_path / "fee-schedule.pdf", "My Bank") == ("Fee schedule", None)
    path.write_text("# My Bank\n## Cards")
    assert ingest.document_source(path, "My Bank") == ("E statement", None)


def test_section_names_what_the_chunk_covers():
    one = "# Guide\n## Cards\n### Fees\nRs 100"
    two = "# Guide\n## Cards\n### Fees\nRs 100\n### Limits\nRs 500"
    unrelated = "# Guide\n## Cards\nRs 100\n## Loans\nRs 500"
    assert ingest.section_of(one, "Guide") == "Cards > Fees"
    assert ingest.section_of(two, "Guide") == "Cards > Fees, Limits"
    assert ingest.section_of(unrelated, "Guide") == "Cards, Loans"
    assert ingest.section_of(unrelated + "\n## Tax\nx\n## Lockers\ny", "Guide") == "Cards, Loans, Tax…"
    assert ingest.section_of("# Guide\nWelcome", "Guide") is None


def test_each_topic_gets_its_own_collection(kb, embedder):
    async def go():
        client = AsyncQdrantClient(":memory:")
        (kb / "cards").rename(kb / "debit_cards")
        await load(client, embedder, kb)
        names = {c.name for c in (await client.get_collections()).collections}
        assert names == {"bahl__deposit", "bahl__debit-cards"}

    asyncio.run(go())


def test_a_failing_ai_service_stops_the_run(kb, embedder):
    async def down(texts):
        raise APIConnectionError(request=httpx.Request("POST", "http://test"))

    embedder.embed = down
    with pytest.raises(APIConnectionError):
        asyncio.run(load(AsyncQdrantClient(":memory:"), embedder, kb))


def test_batches_stay_within_both_limits(monkeypatch):
    monkeypatch.setattr(ingest, "MAX_BATCH_CHUNKS", 3)
    assert [len(b) for b in ingest.batch_by_tokens([{"text": "fee"}] * 7)] == [3, 3, 1]
    monkeypatch.setattr(ingest, "MAX_BATCH_TOKENS", 2)
    assert [len(b) for b in ingest.batch_by_tokens([{"text": "fee"}] * 5)] == [2, 2, 1]


FEES = """# Schedule of Charges

### Credit Card

**Annual Fee — Primary Card**

| Card | Annual Fee | Condition for a full reversal |
|---|---|---|
| Platinum | Rs. 20,000 | Rs. 250,000 spend within 90 days |

**Annual Fee — Supplementary Card** (one amount, *not stacked*)

| Card | Annual Fee | Condition for a full reversal |
|---|---|---|
| Platinum | Rs. 8,000 | Rs. 150,000 spend within 90 days |

A reversal is never given on the federal excise duty that was charged on the fee.

| Service | Charge | When the charge is taken |
|---|---|---|
| Card upgrade | Rs. 1,000 | Each time a customer asks for a higher card |

**Replacement Fee**

| Card | Charge | When the charge is taken |
|---|---|---|
| Green | Rs. 1,600 | Each time a lost or stolen card is replaced |

| Item | Charge | When the charge is taken |
|---|---|---|
| Balance inquiry | Rs. 300 | Each time it is done at a machine abroad |
"""


def test_a_bold_title_stays_with_its_own_table_only(tmp_path):
    path = tmp_path / "fees.md"
    path.write_text(FEES, encoding="utf-8")
    chunks = ingest.chunk_document(path, "d", "Schedule of Charges", Settings(_env_file=None))

    def with_text(text):
        return next(c for c in chunks if text in c["text"] and "|" in c["text"])

    names = ("20,000", "8,000", "Card upgrade", "1,600", "Balance inquiry")
    primary, supplementary, upgrade, replacement, inquiry = map(with_text, names)
    assert "#### Replacement Fee" in replacement["text"] and "Replacement Fee" not in inquiry["text"]
    assert "Primary Card" in primary["text"] and "Supplementary" not in primary["text"]
    assert "Supplementary Card" in supplementary["text"] and "Primary" not in supplementary["text"]
    assert "Annual Fee —" not in upgrade["text"]
    assert all("### Credit Card" in c["text"] for c in (primary, supplementary, upgrade, replacement, inquiry))
    duty = next(c for c in chunks if "excise duty" in c["text"])
    assert "Supplementary Card" not in duty["text"].split("A reversal")[0]


def test_bold_text_without_a_table_is_unchanged():
    text = "# Cards\n\n**Note**\n\nCall us.\n"
    assert ingest.title_tables(text) == text


def test_a_table_piece_is_named_after_its_own_section():
    """The line above "## Cards" was carried over from the piece before."""
    text = (
        "# Fees\nNo reversal is given.\n\n## Cards\n### Credit Card\n#### Replacement Fee\n"
        "| Card | Fee |\n| Gold | Rs. 1,600 |"
    )
    assert ingest.section_of(text, "Fees") == "Cards > Credit Card > Replacement Fee"


def test_faq_questions_become_headings():
    """Each answer is filed under its own question, not under the question heading above them all."""
    text = (
        "# FAQ\n## What is the fee for card A?\nA costs 1.\n"
        "**Q What is the fee for card B?**\n**A** B costs 2.\n"
        "Q **How do I apply for card C?**\nA At a branch.\n"
        "**Q:** **What is the limit for card D?**\n**A:** 3.\n"
        "Quick facts?\n"
    )
    assert ingest.question_headings(text).split("\n") == [
        "# FAQ",
        "## What is the fee for card A?",
        "A costs 1.",
        "## What is the fee for card B?",
        "**A** B costs 2.",
        "## How do I apply for card C?",
        "A At a branch.",
        "## What is the limit for card D?",
        "**A:** 3.",
        "Quick facts?",
        "",
    ]


def test_faq_questions_go_below_a_section_that_is_not_a_question():
    assert ingest.question_headings("## Cards\n**Q Can I travel with it?**") == "## Cards\n### Can I travel with it?"
