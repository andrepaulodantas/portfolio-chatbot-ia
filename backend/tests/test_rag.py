"""Retrieval over the local Markdown corpus."""

from __future__ import annotations

from app.config import data_dir
from app.rag import build_index


def test_mock_question_hits_mock_document() -> None:
    index = build_index(data_dir(), "tfidf")
    hits = index.search("Como funciona o modo mock?", 3)
    assert hits[0].chunk.source == "data/modo-mock.md"
    assert hits[0].score > 0


def test_profile_question_hits_profile() -> None:
    index = build_index(data_dir(), "tfidf")
    hits = index.search("Quem é André Paulo Dantas de Araújo na UFF?", 3)
    assert hits[0].chunk.source == "data/perfil.md"


def test_accent_folding_finds_computer_vision() -> None:
    index = build_index(data_dir(), "tfidf")
    hits = index.search("visao computacional detector de objetos", 3)
    assert hits[0].chunk.source == "data/visao-computacional.md"


def test_tfidf_term_finds_retrieval_note() -> None:
    index = build_index(data_dir(), "tfidf")
    hits = index.search("TfidfVectorizer unigramas e bigramas", 3)
    assert hits[0].chunk.source == "data/recuperacao.md"


def test_local_hash_backend_is_offline() -> None:
    index = build_index(data_dir(), "local-hash")
    assert index.backend == "local-hash"
    hits = index.search("MOCK_TOKEN_DELAY_MS", 3)
    assert hits[0].chunk.source == "data/modo-mock.md"


def test_embeddings_fall_back_to_tfidf(monkeypatch) -> None:
    monkeypatch.delenv("EMBEDDING_MODEL", raising=False)
    index = build_index(data_dir(), "embeddings")
    assert index.requested == "embeddings"
    assert index.backend == "tfidf"
    hits = index.search("localStorage fonte.v1", 3)
    assert hits[0].chunk.source == "data/arquitetura.md"


def test_unknown_query_is_not_answered_from_outside_knowledge() -> None:
    index = build_index(data_dir(), "tfidf")
    hits = index.search("Qual é a capital da França?", 3)
    assert hits == []
    from app.llm import compose_answer

    catalog = sorted({chunk.source for chunk in index.chunks})
    answer = compose_answer("Qual é a capital da França?", hits, catalog)
    assert answer.startswith("Não encontrei isso nos documentos indexados.")
    assert "Paris" not in answer


def test_retrieval_question_hits_the_retriever_note() -> None:
    index = build_index(data_dir(), "tfidf")
    hits = index.search("Como a recuperação escolhe os trechos?", 3)
    assert hits[0].chunk.source == "data/recuperacao.md"
