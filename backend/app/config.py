from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv


def _env_str(name: str, default: str = "") -> str:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip()


def _env_bool(name: str, default: bool = False) -> bool:
    raw = _env_str(name, "")
    if not raw:
        return default
    return raw.lower() in {"1", "true", "yes", "on"}


def _clamp_int(value: int, *, minimum: int, maximum: int) -> int:
    return max(minimum, min(maximum, value))


def _env_int(name: str, default: int, *, minimum: int, maximum: int) -> int:
    raw = _env_str(name, "")
    if not raw:
        return _clamp_int(default, minimum=minimum, maximum=maximum)
    try:
        parsed = int(raw)
    except ValueError:
        parsed = default
    return _clamp_int(parsed, minimum=minimum, maximum=maximum)


def _parse_cors_origins(raw: str) -> list[str]:
    if not raw.strip():
        return ["http://localhost:3000", "http://127.0.0.1:3000"]
    origins = [part.strip() for part in raw.split(",") if part.strip()]
    return origins or ["http://localhost:3000", "http://127.0.0.1:3000"]


@dataclass(frozen=True)
class Settings:
    memora_env: str
    main_llm_provider: str
    main_llm_model: str
    ollama_base_url: str
    ollama_llm_model: str
    ollama_reasoning_effort: str
    memora_analyzer_model: str
    gemini_api_key: str
    timeout_ms: int
    gemini_max_attempts: int
    max_request_bytes: int
    max_sessions: int
    cors_origins: list[str]
    progress_memory_enabled: bool
    rate_limit_max_requests: int
    rate_limit_window_seconds: float


def load_settings(*, dotenv: bool = True) -> Settings:
    if dotenv:
        load_dotenv()

    provider = _env_str("MAIN_LLM_PROVIDER", "ollama").lower()
    if provider not in {"ollama", "gemini"}:
        provider = "ollama"

    gemini_key = _env_str("GEMINI_API_KEY") or _env_str("GOOGLE_API_KEY")

    effort = _env_str("OLLAMA_REASONING_EFFORT", "low").lower()
    if effort not in {"low", "medium", "high"}:
        effort = "low"

    return Settings(
        memora_env=_env_str("MEMORA_ENV", "development") or "development",
        main_llm_provider=provider,
        main_llm_model=_env_str("MAIN_LLM_MODEL", "gpt-oss:20b") or "gpt-oss:20b",
        ollama_base_url=_env_str("OLLAMA_BASE_URL", "http://localhost:11434/v1")
        or "http://localhost:11434/v1",
        ollama_llm_model=_env_str("OLLAMA_LLM_MODEL", "gpt-oss:20b") or "gpt-oss:20b",
        ollama_reasoning_effort=effort,
        memora_analyzer_model=_env_str("MEMORA_ANALYZER_MODEL", "gemini-2.5-flash")
        or "gemini-2.5-flash",
        gemini_api_key=gemini_key,
        timeout_ms=_env_int("MEMORA_TIMEOUT_MS", 45000, minimum=1000, maximum=300000),
        gemini_max_attempts=_env_int("MEMORA_GEMINI_MAX_ATTEMPTS", 2, minimum=1, maximum=5),
        max_request_bytes=_env_int(
            "MEMORA_MAX_REQUEST_BYTES", 262144, minimum=1024, maximum=5_000_000
        ),
        max_sessions=_env_int("MEMORA_MAX_SESSIONS", 500, minimum=1, maximum=10000),
        cors_origins=_parse_cors_origins(_env_str("MEMORA_CORS_ORIGINS", "")),
        progress_memory_enabled=_env_bool("PROGRESS_MEMORY_ENABLED", False),
        rate_limit_max_requests=_env_int(
            "MEMORA_RATE_LIMIT_MAX", 60, minimum=1, maximum=10000
        ),
        rate_limit_window_seconds=float(
            _env_int("MEMORA_RATE_LIMIT_WINDOW_SECONDS", 60, minimum=1, maximum=3600)
        ),
    )
