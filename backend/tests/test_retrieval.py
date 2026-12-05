from orion.retrieval import Passage, rerank_by_query_terms


def test_exact_product_moves_up():
    passages = [
        Passage(text="Fibre 100 package: Rs 4,000 per month", score=0.9, heading="Fibre 100"),
        Passage(text="Student discount: 10% on any package", score=0.8, heading="Discounts"),
        Passage(text="Fibre 50 package: Rs 2,500 per month", score=0.5, heading="Fibre 50"),
    ]
    top = rerank_by_query_terms(passages, "fibre 50 price", limit=2)
    assert top[0].heading == "Fibre 50"


def test_no_terms_keeps_order():
    passages = [Passage(text="a", score=1.0), Passage(text="b", score=0.5)]
    assert rerank_by_query_terms(passages, "?", limit=1) == passages[:1]
