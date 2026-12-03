from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.app.ai_pipeline.optimizer import optimize_context
from backend.app.config import Settings, load_settings
from backend.app.core.security import (
    BodyLimitMiddleware,
    SecurityHeadersMiddleware,
    SlidingWindowRateLimiter,
)
from backend.app.db.repository import SessionRepository
from backend.app.providers.base import CompletionResult, ProviderError
from backend.app.providers.gemini import GeminiProvider
from backend.app.providers.ollama import OllamaProvider
from backend.app.schemas import (
    ChatRequest,
    ChatResponse,
    HealthResponse,
    SessionCreateResponse,
)


class SessionCreateRequest(BaseModel):
    label: str | None = Field(default=None, max_length=256)


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or load_settings()
    repo = SessionRepository(max_sessions=cfg.max_sessions)
    rate_limiter = SlidingWindowRateLimiter(
        max_requests=cfg.rate_limit_max_requests,
        window_seconds=cfg.rate_limit_window_seconds,
    )

    app = FastAPI(title="Memora", version="0.1.0")
    app.state.settings = cfg
    app.state.repo = repo
    app.state.rate_limiter = rate_limiter

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(BodyLimitMiddleware, max_bytes=cfg.max_request_bytes)
    app.add_middleware(SecurityHeadersMiddleware)

    def _select_provider_name(requested: str | None) -> str:
        name = (requested or cfg.main_llm_provider or "ollama").lower()
        if name not in {"ollama", "gemini"}:
            name = "ollama"
        return name

    def _resolve_model(provider_name: str, requested: str | None) -> str:
        if requested:
            return requested
        if provider_name == "gemini":
            return cfg.memora_analyzer_model
        if cfg.main_llm_provider == "ollama":
            return cfg.ollama_llm_model or cfg.main_llm_model
        return cfg.main_llm_model

    def _run_completion(
        provider_name: str,
        model: str,
        messages: list[dict[str, Any]],
        api_key: str | None,
    ) -> CompletionResult:
        if provider_name == "gemini":
            provider = GeminiProvider(
                api_key=cfg.gemini_api_key,
                model=model,
                timeout_ms=cfg.timeout_ms,
                max_attempts=cfg.gemini_max_attempts,
            )
            return provider.complete(messages, model=model, api_key_override=api_key)
        provider = OllamaProvider(
            base_url=cfg.ollama_base_url,
            model=model,
            timeout_ms=cfg.timeout_ms,
            reasoning_effort=cfg.ollama_reasoning_effort,
        )
        return provider.complete(messages, model=model)

    # Allow tests to monkeypatch completion without hitting the network.
    app.state.run_completion = _run_completion

    @app.get("/v1/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            env=cfg.memora_env,
            main_provider=cfg.main_llm_provider,
            main_model=cfg.main_llm_model,
            persistence="available" if repo.persistence_available else "unavailable",
        )

    @app.post("/v1/sessions", response_model=SessionCreateResponse)
    def create_session(body: SessionCreateRequest | None = None) -> SessionCreateResponse:
        label = body.label if body else None
        record, raw_token = repo.create_session(label=label)
        return SessionCreateResponse(
            session_id=record.session_id,
            session_token=raw_token,
            label=record.label,
        )

    @app.post("/v1/chat/completions", response_model=ChatResponse)
    def chat_completions(
        payload: ChatRequest,
        request: Request,
        x_session_token: str | None = Header(default=None),
    ) -> ChatResponse:
        client_host = request.client.host if request.client else "unknown"
        rate_key = f"{payload.session_id}:{client_host}"
        if not rate_limiter.allow(rate_key):
            raise HTTPException(status_code=429, detail="Rate limit exceeded")

        session = repo.get_session(payload.session_id, x_session_token)
        if session is None:
            raise HTTPException(status_code=404, detail="Session not found")

        optimization = optimize_context(list(payload.items), payload.message)
        provider_name = _select_provider_name(payload.provider)
        model = _resolve_model(provider_name, payload.model)

        answer: str | None = None
        provider_status = "ok"
        try:
            result = app.state.run_completion(
                provider_name,
                model,
                optimization.messages,
                payload.api_key,
            )
            answer = result.text
            provider_status = result.status
            provider_name = result.provider or provider_name
            model = result.model or model
        except ProviderError as exc:
            answer = None
            provider_status = f"failed:{exc.code}"

        metrics_dict = optimization.metrics.model_dump()
        repo.record_metrics(payload.session_id, metrics_dict)
        repo.record_event(
            payload.session_id,
            "chat_completion",
            {
                "provider": provider_name,
                "model": model,
                "provider_status": provider_status,
                "message": payload.message,
                "answer": answer,
                "api_key": payload.api_key,
                "decisions": [d.model_dump() for d in optimization.decisions],
                "metrics": metrics_dict,
            },
        )

        return ChatResponse(
            session_id=payload.session_id,
            answer=answer,
            provider=provider_name,
            model=model,
            provider_status=provider_status,
            metrics=optimization.metrics,
            decisions=optimization.decisions,
        )

    return app


app = create_app()
