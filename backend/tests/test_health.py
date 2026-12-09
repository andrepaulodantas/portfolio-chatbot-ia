"""Health and index shape."""

from __future__ import annotations


def test_root(client) -> None:
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["name"] == "Fonte"


def test_health_reports_mock_and_corpus(client) -> None:
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert body["mode"] == "mock"
    assert body["model"] is None
    assert body["retriever"] == "tfidf"
    assert body["documents"] == 6
    assert body["chunks"] >= 6
    assert "data/modo-mock.md" in body["sources"]
    assert "data/perfil.md" in body["sources"]
