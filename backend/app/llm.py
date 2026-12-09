"""Answer generation: a remote chat model, or an extractive local answer."""

from __future__ import annotations

import json
import re
from collections.abc import AsyncIterator

import httpx

from app.config import api_key, llm_base_url, llm_model, token_delay_seconds
from app.rag import Hit, tokenize

_PT = {
    "como",
    "que",
    "qual",
    "quais",
    "para",
    "uma",
    "funciona",
    "sobre",
    "quem",
    "este",
    "esta",
    "nao",
    "não",
    "modo",
    "documentos",
    "quando",
    "onde",
    "porque",
    "isso",
    "essa",
    "esse",
    "pelo",
    "pela",
    "voce",
    "você",
    "dos",
    "das",
    "com",
    "sem",
}
_EN = {
    "how",
    "what",
    "who",
    "the",
    "does",
    "this",
    "about",
    "where",
    "when",
    "which",
    "why",
    "from",
    "with",
    "that",
    "are",
    "is",
    "does",
    "can",
    "work",
}
_SENTENCE = re.compile(r"(?<=[.!?])\s+")
_ACCENT = re.compile(r"[áàâãéêíóôõúç]")


def detect_language(text: str) -> str:
    tokens = set(re.findall(r"[a-zà-ÿ]+", text.lower()))
    portuguese = len(tokens & _PT)
    english = len(tokens & _EN)
    if portuguese == 0 and english == 0:
        return "pt" if _ACCENT.search(text.lower()) else "en" if text.isascii() else "pt"
    return "pt" if portuguese >= english else "en"


def compose_answer(question: str, hits: list[Hit], catalog: list[str] | None = None) -> str:
    language = detect_language(question)
    if not _covered(question, hits):
        return _unknown(language, catalog or [])
    sentences = _select_sentences(question, hits)
    title = hits[0].chunk.title if hits else ""
    if language == "pt":
        opening = "Pelo que está nos documentos:"
        closing = f"Trecho usado: {title}." if title else ""
    else:
        opening = "From the project documents:"
        closing = f"Passage used: {title}." if title else ""
    body = " ".join(sentences)
    return f"{opening}\n\n{body}\n\n{closing}"


def system_prompt(hits: list[Hit]) -> str:
    blocks = []
    for index, hit in enumerate(hits, start=1):
        blocks.append(
            f"[{index}] {hit.chunk.title} ({hit.chunk.source})\n{hit.chunk.text.strip()}"
        )
    joined = "\n\n".join(blocks) if blocks else "(none)"
    return (
        "You are Fonte, the document-grounded assistant in this portfolio project. "
        "Answer in the same language as the user. Use only the passages below. "
        "If they do not contain the answer, say so in one or two sentences. "
        "Do not invent employers, papers, dates, or biography. "
        "Mention the passage titles you relied on.\n\n"
        f"Passages:\n{joined}"
    )


async def stream_text(text: str) -> AsyncIterator[str]:
    delay = token_delay_seconds()
    parts = re.findall(r"\S+\s*", text)
    buffer = ""
    count = 0
    for part in parts:
        buffer += part
        count += 1
        if count >= 2:
            yield buffer
            buffer = ""
            count = 0
            if delay:
                await _sleep(delay)
    if buffer:
        yield buffer


async def stream_model(messages: list[dict[str, str]], hits: list[Hit]) -> AsyncIterator[str]:
    url = _completions_url(llm_base_url())
    payload = {
        "model": llm_model(),
        "stream": True,
        "temperature": 0.2,
        "messages": [{"role": "system", "content": system_prompt(hits)}, *messages],
    }
    headers = {
        "Authorization": f"Bearer {api_key()}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=60.0) as client:
        async with client.stream("POST", url, json=payload, headers=headers) as response:
            if response.status_code >= 400:
                await response.aread()
                raise RuntimeError(f"llm status {response.status_code}")
            async for line in response.aiter_lines():
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                try:
                    obj = json.loads(data)
                except json.JSONDecodeError:
                    continue
                choices = obj.get("choices") or []
                if not choices:
                    continue
                delta = choices[0].get("delta") or {}
                text = delta.get("content") or ""
                if text:
                    yield text


def _covered(question: str, hits: list[Hit]) -> bool:
    if not hits or hits[0].score <= 0:
        return False
    question_tokens = set(tokenize(question))
    if not question_tokens:
        return False
    overlap = 0
    for hit in hits[:3]:
        overlap = max(overlap, len(question_tokens & set(tokenize(hit.chunk.text))))
    return overlap > 0


def _select_sentences(question: str, hits: list[Hit]) -> list[str]:
    if not hits:
        return []
    return _pick_from_hit(question, hits[0], limit=2)


def _pick_from_hit(question: str, hit: Hit, limit: int) -> list[str]:
    sentences = _sentences(hit.chunk.text)
    if not sentences:
        return []
    question_tokens = set(tokenize(question))
    scores = [len(question_tokens & set(tokenize(sentence))) for sentence in sentences]
    best = max(scores)
    if best <= 0:
        return [_trim(sentences[0])]
    start = scores.index(best)
    return [_trim(sentence) for sentence in sentences[start : start + limit]]


def best_excerpt(question: str, text: str, limit: int = 240) -> str:
    sentences = _sentences(text)
    if not sentences:
        flat = " ".join(
            line.strip()
            for line in text.splitlines()
            if line.strip() and not line.strip().startswith("#")
        )
        return _trim(flat, limit)
    question_tokens = set(tokenize(question))
    best = max(
        sentences,
        key=lambda sentence: len(question_tokens & set(tokenize(sentence))),
    )
    return _trim(best, limit)


def _sentences(text: str) -> list[str]:
    without_heading = re.sub(r"^#{1,6}.*$", " ", text, flags=re.MULTILINE)
    flat = re.sub(r"\s+", " ", without_heading).strip()
    parts = _SENTENCE.split(flat)
    return [part.strip() for part in parts if len(part.strip()) > 40]


def _trim(sentence: str, limit: int = 320) -> str:
    if len(sentence) <= limit:
        return sentence
    cut = sentence[: limit - 1].rsplit(" ", 1)[0]
    return cut.rstrip(".,;:") + "…"


def _unknown(language: str, catalog: list[str]) -> str:
    listed = ", ".join(catalog)
    if language == "pt":
        lead = "Não encontrei isso nos documentos indexados."
        tail = f" O acervo tem: {listed}." if listed else ""
        return lead + tail
    lead = "I could not find that in the indexed documents."
    tail = f" The corpus has: {listed}." if listed else ""
    return lead + tail


def _completions_url(base: str) -> str:
    if base.endswith("/chat/completions"):
        return base
    return f"{base}/chat/completions"


async def _sleep(seconds: float) -> None:
    import asyncio

    await asyncio.sleep(seconds)
