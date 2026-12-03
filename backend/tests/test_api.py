from __future__ import annotations

from fastapi.testclient import TestClient

from backend.app.config import Settings
from backend.app.main import create_app
from backend.app.providers.base import CompletionResult, ProviderError


def _settings(**overrides) -> Settings:
    base = Settings(
        memora_env="test",
        main_llm_provider="ollama",
        main_llm_model="gpt-oss:20b",
        ollama_base_url="http://localhost:11434/v1",
        ollama_llm_model="gpt-oss:20b",
        ollama_reasoning_effort="low",
        memora_analyzer_model="gemini-2.5-flash",
        gemini_api_key="",
        timeout_ms=5000,
        gemini_max_attempts=1,
        max_request_bytes=262144,
        max_sessions=50,
        cors_origins=["http://localhost:3000"],
        progress_memory_enabled=False,
        rate_limit_max_requests=1000,
        rate_limit_window_seconds=60.0,
    )
    if not overrides:
        return base
    data = base.__dict__.copy()
    data.update(overrides)
    return Settings(**data)


def _client(settings: Settings | None = None) -> TestClient:
    app = create_app(settings or _settings())

    def _fake_completion(provider_name, model, messages, api_key):
        return CompletionResult(
            text="mocked answer",
            provider=provider_name,
            model=model,
            status="ok",
            input_tokens=3,
            output_tokens=2,
        )

    app.state.run_completion = _fake_completion
    return TestClient(app)


def test_health_endpoint():
    client = _client()
    res = client.get("/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["env"] == "test"
    assert body["main_provider"] == "ollama"
    assert body["main_model"] == "gpt-oss:20b"
    assert body["persistence"] in {"available", "unavailable"}
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("Cache-Control") == "no-store"


def test_create_session_and_chat_success():
    client = _client()
    sess = client.post("/v1/sessions", json={"label": "demo"})
    assert sess.status_code == 200
    data = sess.json()
    assert data["session_id"].startswith("sess_")
    assert data["session_token"]
    assert data["label"] == "demo"

    chat = client.post(
        "/v1/chat/completions",
        headers={"X-Session-Token": data["session_token"]},
        json={
            "session_id": data["session_id"],
            "message": "Hello Memora",
            "items": [
                {"id": "1", "role": "system", "content": "Be helpful"},
                {"id": "2", "role": "user", "content": "prior note"},
            ],
        },
    )
    assert chat.status_code == 200
    payload = chat.json()
    assert payload["answer"] == "mocked answer"
    assert payload["provider_status"] == "ok"
    assert payload["metrics"]["baseline_tokens"] >= payload["metrics"]["optimized_tokens"]
    assert isinstance(payload["decisions"], list)
    assert len(payload["decisions"]) == 2


def test_chat_invalid_token_returns_404():
    client = _client()
    sess = client.post("/v1/sessions", json={})
    session_id = sess.json()["session_id"]
    res = client.post(
        "/v1/chat/completions",
        headers={"X-Session-Token": "totally-wrong-token"},
        json={"session_id": session_id, "message": "hi"},
    )
    assert res.status_code == 404


def test_chat_missing_token_returns_404():
    client = _client()
    sess = client.post("/v1/sessions", json={})
    session_id = sess.json()["session_id"]
    res = client.post(
        "/v1/chat/completions",
        json={"session_id": session_id, "message": "hi"},
    )
    assert res.status_code == 404


def test_oversized_items_list_returns_422():
    client = _client()
    sess = client.post("/v1/sessions", json={})
    token = sess.json()["session_token"]
    session_id = sess.json()["session_id"]
    items = [
        {"id": f"i{i}", "role": "user", "content": f"item-{i}"}
        for i in range(81)
    ]
    res = client.post(
        "/v1/chat/completions",
        headers={"X-Session-Token": token},
        json={"session_id": session_id, "message": "too many", "items": items},
    )
    assert res.status_code == 422


def test_oversized_body_returns_413():
    client = _client(_settings(max_request_bytes=256))
    huge = "x" * 1024
    res = client.post(
        "/v1/sessions",
        content=f'{{"label":"{huge}"}}',
        headers={"Content-Type": "application/json"},
    )
    assert res.status_code == 413


def test_provider_error_returns_failed_status_without_crash():
    app = create_app(_settings())

    def _boom(provider_name, model, messages, api_key):
        raise ProviderError("timeout", "simulated timeout")

    app.state.run_completion = _boom
    client = TestClient(app)
    sess = client.post("/v1/sessions", json={})
    data = sess.json()
    res = client.post(
        "/v1/chat/completions",
        headers={"X-Session-Token": data["session_token"]},
        json={"session_id": data["session_id"], "message": "ping"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["answer"] is None
    assert body["provider_status"] == "failed:timeout"
