"""Sources: SOURCES-line parsing and id lookup (ported from Orion-1)."""

from orion.citations import (
    extract_source_ids,
    format_sources_section,
    pick_sources,
    to_widget_sources,
)


def test_extract_source_ids():
    answer = "## Fibre 50 Package\n\n| A | B |\n|---|---|\n| x | y |"
    assert extract_source_ids(answer + "\n\nSOURCES: 3, 7") == (answer, [3, 7])
    assert extract_source_ids(answer + "\n**SOURCES:** 2, 5\n") == (answer, [2, 5])
    assert extract_source_ids("Hi, How can I assist you today?\nSOURCES: none") == (
        "Hi, How can I assist you today?",
        [],
    )
    assert extract_source_ids("sources: 4") == ("", [4])
    # No line (fixed reply / fallback): answer untouched.
    assert extract_source_ids(answer) == (answer, [])
    # Answer text that merely starts with "Sources:" is kept.
    text = "Sources: salary, business\nFinal sentence."
    assert extract_source_ids(text) == (text, [])
    # Model put a follow-up after the SOURCES line: still stripped, never leaks.
    assert extract_source_ids("Answer.\nSOURCES: 4\nAnything else?") == (
        "Answer.\nAnything else?",
        [4],
    )
    # Stray inline labels are removed.
    assert extract_source_ids("Fee is Rs. 500 [Source 2].\nSOURCES: 2") == ("Fee is Rs. 500.", [2])
    assert extract_source_ids("SOURCES: [3], [5]") == ("", [3, 5])
    # Glued to the last sentence (seen live with gpt-5-nano).
    assert extract_source_ids("I do not have this information. SOURCES: none") == (
        "I do not have this information.",
        [],
    )
    assert extract_source_ids("Fee is Rs. 500. **SOURCES:** 4, 6") == ("Fee is Rs. 500.", [4, 6])
    assert extract_source_ids(None) == (None, [])
    # A line ending in "sources:" is answer text, not the SOURCES line.
    text = "**Funding sources:**\n- Salary\n- Business income"
    assert extract_source_ids(text) == (text, [])
    assert extract_source_ids("Accepted income sources:") == ("Accepted income sources:", [])
    # Ids written as labels: still parsed, label never leaks.
    assert extract_source_ids("Answer.\nSOURCES: [Source 2]") == ("Answer.", [2])
    assert extract_source_ids("Answer. SOURCES: [Source 2], [Source 5]") == ("Answer.", [2, 5])
    # Glued after Markdown, a table cell, an emoji or a number: still stripped.
    assert extract_source_ids("**Rs. 500** SOURCES: 4") == ("**Rs. 500**", [4])
    assert extract_source_ids("| A | Rs. 500 | SOURCES: 2") == ("| A | Rs. 500 |", [2])
    assert extract_source_ids("Thanks 😊 SOURCES: none") == ("Thanks 😊", [])
    assert extract_source_ids("Total 500 SOURCES: 4") == ("Total 500", [4])
    # Lower-case "sources:" mid-line is answer text, even with a number.
    assert extract_source_ids("Accepted income sources: 3") == ("Accepted income sources: 3", [])


def test_pick_sources():
    source_map = {
        "1": {"document_name": "Packages Guide", "heading": "Fees", "page_number": None},
        "2": {"document_name": "Packages Guide", "heading": "Fees", "page_number": None},
        "3": {"document_name": "Fee Schedule 2026", "heading": "3.2 Late payment", "page_number": 7},
    }
    # Model order kept, made-up id 99 dropped, duplicate of 1 (id 2) dropped.
    assert pick_sources(source_map, [3, 99, 1, 2]) == [
        {"id": 3, "document_name": "Fee Schedule 2026", "heading": "3.2 Late payment", "page_number": 7},
        {"id": 1, "document_name": "Packages Guide", "heading": "Fees", "page_number": None},
    ]
    assert pick_sources({}, [1]) == []


def test_format_sources_section():
    sources = [
        {"id": 3, "document_name": "Packages Guide", "heading": "Fees", "page_number": 4},
        {"id": 1, "document_name": "Fee Schedule 2026", "heading": None, "page_number": None},
    ]
    assert format_sources_section(sources) == (
        "\n\n**Sources**\n- Packages Guide – Fees – p. 4\n- Fee Schedule 2026"
    )
    assert format_sources_section([]) == ""
    assert format_sources_section([{"id": 1}]) == ""



def test_to_widget_sources():
    sources = [
        {"id": 3, "document_name": "Fee Schedule 2026", "heading": "3.2 Late payment", "page_number": 4},
        {"id": 1, "document_name": None, "heading": "x", "page_number": None},
    ]
    assert to_widget_sources(sources) == [
        {"title": "Fee Schedule 2026", "section": "3.2 Late payment", "page": 4}
    ]
