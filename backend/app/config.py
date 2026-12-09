"""Environment for the Fonte API. Values are read on each call."""

from __future__ import annotations

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


def env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


def data_dir() -> Path:
    raw = os.getenv("DATA_DIR", "").strip()
    return Path(raw) if raw else REPO_ROOT / "data"


def llm_base_url() -> str:
    return env("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")


def llm_model() -> str:
    return env("LLM_MODEL", "gpt-4o-mini") or "gpt-4o-mini"


def api_key() -> str:
    return os.getenv("OPENAI_API_KEY", "").strip()


def mock_mode() -> bool:
    return api_key() == ""


def token_delay_seconds() -> float:
    raw = env("MOCK_TOKEN_DELAY_MS", "8")
    try:
        return max(0.0, float(raw) / 1000.0)
    except ValueError:
        return 0.008


def retriever_name() -> str:
    return env("RETRIEVER", "tfidf").lower() or "tfidf"


def cors_origins() -> list[str]:
    raw = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )
    return [item.strip() for item in raw.split(",") if item.strip()]
