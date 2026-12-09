"""Fonte HTTP API."""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from app.config import cors_origins, data_dir, llm_model, mock_mode, retriever_name
from app.llm import best_excerpt, compose_answer, stream_model, stream_text
from app.rag import Hit, Index, build_index
from app.schemas import ChatRequest, Message

log = logging.getLogger("fonte")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.index = build_index(data_dir(), retriever_name())
    yield


app = FastAPI(title="Fonte", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict[str, str]:
    return {"name": "Fonte", "health": "/health", "chat": "/chat"}


@app.get("/health")
def health() -> dict[str, object]:
    index: Index = app.state.index
    documents = sorted({chunk.source for chunk in index.chunks})
    return {
        "status": "ok",
        "mode": "mock" if mock_mode() else "llm",
        "model": None if mock_mode() else llm_model(),
        "retriever": index.backend,
        "retriever_requested": index.requested,
        "documents": len(documents),
        "chunks": len(index.chunks),
        "sources": documents,
    }


@app.post("/chat")
async def chat(body: ChatRequest) -> StreamingResponse:
    question = _latest_user(body.messages)
    index: Index = app.state.index
    hits = index.search(question, body.top_k)
    dialogue = _dialogue(body.messages)
    catalog = sorted({chunk.source for chunk in index.chunks})

    async def events() -> AsyncIterator[str]:
        mode = "mock" if mock_mode() else "llm"
        yield _sse(
            "meta",
            {
                "mode": mode,
                "retriever": index.backend,
                "model": "mock" if mode == "mock" else llm_model(),
            },
        )
        yield _sse("sources", [_source_payload(question, hit) for hit in hits])
        if mode == "llm":
            try:
                async for token in stream_model(dialogue, hits):
                    yield _sse("token", {"text": token})
            except Exception as exc:
                log.warning("model call failed (%s); using local answer", type(exc).__name__)
                mode = "mock-fallback"
                async for token in stream_text(compose_answer(question, hits, catalog)):
                    yield _sse("token", {"text": token})
        else:
            async for token in stream_text(compose_answer(question, hits, catalog)):
                yield _sse("token", {"text": token})
        yield _sse("done", {"mode": mode})

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


def _latest_user(messages: list[Message]) -> str:
    for message in reversed(messages):
        if message.role == "user" and message.content.strip():
            return message.content.strip()
    raise HTTPException(status_code=422, detail="A user message is required.")


def _dialogue(messages: list[Message]) -> list[dict[str, str]]:
    dialogue = [
        {"role": message.role, "content": message.content.strip()}
        for message in messages
        if message.role in ("user", "assistant") and message.content.strip()
    ]
    return dialogue[-12:]


def _source_payload(question: str, hit: Hit) -> dict[str, object]:
    return {
        "id": hit.chunk.id,
        "title": hit.chunk.title,
        "source": hit.chunk.source,
        "score": hit.score,
        "excerpt": best_excerpt(question, hit.chunk.text),
    }


def _sse(event: str, data: object) -> str:
    payload = json.dumps(data, ensure_ascii=False)
    return f"event: {event}\ndata: {payload}\n\n"
