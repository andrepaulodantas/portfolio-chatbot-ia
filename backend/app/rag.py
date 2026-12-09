"""Local retrieval over the Markdown files in data/.

TF-IDF is the default. A hashing embedding runs fully offline when requested.
A sentence-transformer model is optional and falls back to TF-IDF.
"""

from __future__ import annotations

import os
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer, TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.config import REPO_ROOT

_HEADING = re.compile(r"(?=^#{1,3} )", re.MULTILINE)
_TOKEN = re.compile(r"[a-z]{2,}")

# Function words in Portuguese and English. Applied after accent folding.
_STOP = """
de da do das dos e em no na nos nas um uma uns umas que para por com sem sob
sobre entre ser esta estao como mais menos ja tambem nao sim ao aos ou onde
quando porque qual quais quem este esta esses essas isso isto esse essa seu sua
seus suas pelo pela pelos pelas num numa se lhe lhes eu tu ele ela nos voce
voces meu minha the of to and in on for with without from by as is are was were
be been being this that these those it its at or if how what who whom which when
where why not into about your you we they their our can may than then just over
such only other
"""


def fold(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text)
    stripped = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    return stripped.lower()


STOP = frozenset(token for token in _STOP.split() if len(token) >= 2)


def tokenize(text: str) -> list[str]:
    return [token for token in _TOKEN.findall(fold(text)) if token not in STOP]


def _analyzer(text: str) -> list[str]:
    tokens = tokenize(text)
    grams = list(tokens)
    grams.extend(f"{left} {right}" for left, right in zip(tokens, tokens[1:]))
    return grams


@dataclass(frozen=True)
class Chunk:
    id: str
    title: str
    source: str
    text: str


@dataclass(frozen=True)
class Hit:
    chunk: Chunk
    score: float


@dataclass
class Index:
    chunks: list[Chunk]
    backend: str
    requested: str
    matrix: object
    vectorizer: object

    def search(self, query: str, k: int) -> list[Hit]:
        if not self.chunks:
            return []
        limit = max(1, min(k, len(self.chunks)))
        query_vector = self.vectorizer.transform([query])
        if _nnz(query_vector) == 0:
            return []
        scores = cosine_similarity(query_vector, self.matrix).ravel()
        scores = np.nan_to_num(scores, nan=0.0, posinf=0.0, neginf=0.0)
        order = sorted(
            range(len(self.chunks)),
            key=lambda i: (-float(scores[i]), self.chunks[i].id),
        )
        ranked = [Hit(self.chunks[i], round(float(scores[i]), 4)) for i in order]
        if not ranked or ranked[0].score <= 0:
            return []
        best = ranked[0].score
        chosen: list[Hit] = []
        seen: set[str] = set()
        for hit in ranked:
            if hit.chunk.source in seen:
                continue
            if hit.score < best * 0.35:
                continue
            seen.add(hit.chunk.source)
            chosen.append(hit)
            if len(chosen) >= limit:
                break
        return chosen


def load_chunks(directory: Path) -> list[Chunk]:
    chunks: list[Chunk] = []
    if not directory.is_dir():
        return chunks
    for path in sorted(directory.glob("*.md")):
        raw = path.read_text(encoding="utf-8")
        parts = [part.strip() for part in _HEADING.split(raw) if part.strip()]
        if not parts:
            parts = [raw.strip()]
        for number, part in enumerate(parts, start=1):
            if len(part) < 40:
                continue
            chunks.append(
                Chunk(
                    id=f"{path.stem}-{number}",
                    title=_title(part, path.stem),
                    source=_display_source(path),
                    text=part,
                )
            )
    return chunks


def build_index(directory: Path, requested: str | None = None) -> Index:
    name = (requested or "tfidf").strip().lower() or "tfidf"
    chunks = load_chunks(directory)
    if not chunks:
        raise RuntimeError(f"No markdown documents in {directory}")
    if name == "embeddings":
        dense = _try_sentence_index(chunks)
        if dense is not None:
            return dense
        return _tfidf_index(chunks, requested="embeddings")
    if name == "local-hash":
        return _hash_index(chunks)
    return _tfidf_index(chunks, requested="tfidf")


def _tfidf_index(chunks: list[Chunk], requested: str) -> Index:
    vectorizer = TfidfVectorizer(analyzer=_analyzer)
    matrix = vectorizer.fit_transform([chunk.text for chunk in chunks])
    return Index(
        chunks=chunks,
        backend="tfidf",
        requested=requested,
        matrix=matrix,
        vectorizer=vectorizer,
    )


def _hash_index(chunks: list[Chunk]) -> Index:
    vectorizer = HashingVectorizer(
        analyzer=_analyzer,
        n_features=2**12,
        alternate_sign=False,
        norm="l2",
    )
    matrix = vectorizer.transform([chunk.text for chunk in chunks])
    return Index(
        chunks=chunks,
        backend="local-hash",
        requested="local-hash",
        matrix=matrix,
        vectorizer=vectorizer,
    )


def _nnz(matrix: object) -> int:
    if hasattr(matrix, "nnz"):
        return int(matrix.nnz)
    array = np.asarray(matrix)
    return int(np.count_nonzero(array))


def _try_sentence_index(chunks: list[Chunk]) -> Index | None:
    model_name = os.getenv("EMBEDDING_MODEL", "").strip()
    if not model_name:
        return None
    try:
        from sentence_transformers import SentenceTransformer
    except ImportError:
        return None
    try:
        model = SentenceTransformer(model_name)
        matrix = model.encode(
            [chunk.text for chunk in chunks],
            normalize_embeddings=True,
        )
    except Exception:
        return None

    class _Encoder:
        def transform(self, texts: list[str]):
            vectors = model.encode(list(texts), normalize_embeddings=True)
            return np.atleast_2d(vectors)

    return Index(
        chunks=chunks,
        backend="embeddings",
        requested="embeddings",
        matrix=np.atleast_2d(matrix),
        vectorizer=_Encoder(),
    )


def _title(text: str, fallback: str) -> str:
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("#"):
            title = stripped.lstrip("#").strip()
            if title:
                return title
    return fallback.replace("-", " ")


def _display_source(path: Path) -> str:
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.name
