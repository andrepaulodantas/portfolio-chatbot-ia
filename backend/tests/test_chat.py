"""The /chat stream in mock mode and when the provider fails."""

from __future__ import annotations

import json

from app.llm import detect_language


def _events(raw: str) -> list[tuple[str, object]]:
    parsed: list[tuple[str, object]] = []
    for block in raw.split("\n\n"):
        if not block.strip():
            continue
        event = "message"
        data_lines: list[str] = []
        for line in block.splitlines():
            if line.startswith("event:"):
                event = line[6:].strip()
            elif line.startswith("data:"):
                value = line[5:]
                data_lines.append(value[1:] if value.startswith(" ") else value)
        raw_data = "\n".join(data_lines)
        try:
            payload: object = json.loads(raw_data)
        except json.JSONDecodeError:
            payload = raw_data
        parsed.append((event, payload))
    return parsed


def _text(events: list[tuple[str, object]]) -> str:
    parts: list[str] = []
    for name, payload in events:
        if name == "token" and isinstance(payload, dict):
            parts.append(str(payload.get("text", "")))
    return "".join(parts)


def test_mock_stream_cites_passages(client) -> None:
    response = client.post(
        "/chat",
        json={"messages": [{"role": "user", "content": "Como funciona o modo mock?"}]},
    )
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    events = _events(response.text)
    names = [name for name, _ in events]
    assert names[0] == "meta"
    assert "sources" in names
    assert "token" in names
    assert names[-1] == "done"
    meta = events[0][1]
    assert isinstance(meta, dict)
    assert meta["mode"] == "mock"
    sources = next(payload for name, payload in events if name == "sources")
    assert isinstance(sources, list)
    assert sources[0]["source"] == "data/modo-mock.md"
    assert "test-key" not in response.text
    answer = _text(events)
    assert "Pelo que está nos documentos:" in answer
    assert "OPENAI_API_KEY" in answer
    done = events[-1][1]
    assert isinstance(done, dict)
    assert done["mode"] == "mock"


def test_english_question_stays_in_english(client) -> None:
    response = client.post(
        "/chat",
        json={"messages": [{"role": "user", "content": "How does mock mode work?"}]},
    )
    answer = _text(_events(response.text))
    assert answer.startswith("From the project documents:")
    assert "OPENAI_API_KEY" in answer


def test_unknown_question_does_not_invent(client) -> None:
    response = client.post(
        "/chat",
        json={"messages": [{"role": "user", "content": "Qual é a capital da França?"}]},
    )
    answer = _text(_events(response.text))
    assert "Não encontrei isso nos documentos indexados." in answer
    assert "Paris" not in answer
    assert "data/perfil.md" in answer


def test_rejects_blank_and_non_user(client) -> None:
    blank = client.post("/chat", json={"messages": [{"role": "user", "content": "   "}]})
    assert blank.status_code == 422
    assistant_only = client.post(
        "/chat",
        json={"messages": [{"role": "assistant", "content": "oi"}]},
    )
    assert assistant_only.status_code == 422


def test_provider_failure_falls_back(client, monkeypatch) -> None:
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    monkeypatch.setenv("LLM_BASE_URL", "http://llm.test/v1")
    monkeypatch.setenv("LLM_MODEL", "demo-model")

    class BoomClient:
        def __init__(self, *args, **kwargs) -> None:
            del args, kwargs

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args) -> bool:
            del args
            return False

        def stream(self, *args, **kwargs):
            del args, kwargs
            raise RuntimeError("connection refused")

    monkeypatch.setattr("app.llm.httpx.AsyncClient", BoomClient)
    response = client.post(
        "/chat",
        json={"messages": [{"role": "user", "content": "Como funciona o modo mock?"}]},
    )
    assert response.status_code == 200
    events = _events(response.text)
    answer = _text(events)
    assert "Pelo que está nos documentos:" in answer
    assert "test-key" not in response.text
    done = events[-1][1]
    assert isinstance(done, dict)
    assert done["mode"] == "mock-fallback"


def test_provider_request_shape(client, monkeypatch) -> None:
    monkeypatch.setenv("OPENAI_API_KEY", "test-key")
    monkeypatch.setenv("LLM_BASE_URL", "http://llm.test/v1")
    monkeypatch.setenv("LLM_MODEL", "demo-model")
    captured: dict[str, object] = {}

    class FakeStream:
        status_code = 200

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args) -> bool:
            del args
            return False

        async def aread(self) -> bytes:
            return b""

        async def aiter_lines(self):
            yield 'data: {"choices":[{"delta":{"content":"Resposta do modelo."}}]}'
            yield "data: [DONE]"

    class FakeClient:
        def __init__(self, *args, **kwargs) -> None:
            del args, kwargs

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args) -> bool:
            del args
            return False

        def stream(self, method, url, json=None, headers=None):
            captured["method"] = method
            captured["url"] = url
            captured["json"] = json
            captured["auth"] = (headers or {}).get("Authorization")
            return FakeStream()

    monkeypatch.setattr("app.llm.httpx.AsyncClient", FakeClient)
    response = client.post(
        "/chat",
        json={
            "messages": [
                {"role": "user", "content": "Como funciona o modo mock?"},
            ]
        },
    )
    assert response.status_code == 200
    assert captured["method"] == "POST"
    assert captured["url"] == "http://llm.test/v1/chat/completions"
    assert captured["auth"] == "Bearer test-key"
    payload = captured["json"]
    assert isinstance(payload, dict)
    assert payload["model"] == "demo-model"
    assert payload["stream"] is True
    assert payload["messages"][0]["role"] == "system"
    assert "modo mock" in payload["messages"][1]["content"]
    assert "Resposta do modelo." in _text(_events(response.text))
    assert "test-key" not in response.text
    done = _events(response.text)[-1][1]
    assert isinstance(done, dict)
    assert done["mode"] == "llm"


def test_language_detection() -> None:
    assert detect_language("Como funciona o modo mock?") == "pt"
    assert detect_language("How does mock mode work?") == "en"
    assert detect_language("Qual é a capital da França?") == "pt"
