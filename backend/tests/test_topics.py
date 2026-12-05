import json

import pytest

from orion.ingest import kb_files
from orion.topics import TopicsUnavailableError, load_topics


def test_load_topics_reads_query_engine_format(tmp_path):
    f = tmp_path / "qe.json"
    f.write_text(json.dumps({"Deposit": {"query_engine": "deposit", "description": "Savings and current accounts."}}))
    assert load_topics(f) == {"deposit": "Savings and current accounts."}


@pytest.mark.parametrize("content", ["not json", "{}", '{"x": {"query_engine": "x"}}'])
def test_load_topics_rejects_bad_files(tmp_path, content):
    f = tmp_path / "qe.json"
    f.write_text(content)
    with pytest.raises(TopicsUnavailableError):
        load_topics(f)


def test_kb_files_uses_top_level_folder_as_topic(tmp_path):
    (tmp_path / "deposit" / "savings").mkdir(parents=True)
    (tmp_path / "deposit" / "savings" / "a.md").write_text("# A")
    (tmp_path / "schedule_of_charges").mkdir()
    (tmp_path / "schedule_of_charges" / "soc.pdf").write_bytes(b"%PDF")
    (tmp_path / "notes.txt").write_text("skip")
    (tmp_path / "root.md").write_text("no topic folder")
    assert [(p.name, t) for p, t in kb_files(tmp_path)] == [("a.md", "deposit"), ("soc.pdf", "schedule_of_charges")]
