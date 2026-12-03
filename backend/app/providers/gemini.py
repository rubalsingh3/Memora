from __future__ import annotations

import time
from typing import Any

import httpx

from backend.app.providers.base import CompletionResult, ProviderError


class GeminiProvider:
    def __init__(
        self,
        *,
        api_key: str | None = None,
        model: str = "gemini-2.5-flash",
        timeout_ms: int = 45000,
        max_attempts: int = 2,
        client: httpx.Client | None = None,
    ) -> None:
        self.api_key = (api_key or "").strip()
        self.model = model
        self.timeout_ms = timeout_ms
        self.max_attempts = max(1, int(max_attempts))
        self._client = client

    def complete(
        self,
        messages: list[dict[str, Any]],
        *,
        model: str | None = None,
        api_key_override: str | None = None,
    ) -> CompletionResult:
        key = (api_key_override or self.api_key or "").strip()
        if not key:
            raise ProviderError("missing_api_key", "Gemini API key is not configured")

        chosen_model = model or self.model
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{chosen_model}:generateContent"
        )
        payload = {
            "contents": self._to_gemini_contents(messages),
        }
        timeout = httpx.Timeout(self.timeout_ms / 1000.0)
        owns_client = self._client is None
        client = self._client or httpx.Client(timeout=timeout)

        last_error: ProviderError | None = None
        try:
            for attempt in range(1, self.max_attempts + 1):
                try:
                    response = client.post(url, params={"key": key}, json=payload)
                except httpx.TimeoutException as exc:
                    last_error = ProviderError("timeout", "Gemini request timed out")
                    if attempt >= self.max_attempts:
                        raise last_error from exc
                    time.sleep(0.05 * attempt)
                    continue
                except httpx.HTTPError as exc:
                    last_error = ProviderError(
                        "connection_error", f"Gemini connection failed: {exc}"
                    )
                    if attempt >= self.max_attempts:
                        raise last_error from exc
                    time.sleep(0.05 * attempt)
                    continue

                if response.status_code >= 400:
                    last_error = ProviderError(
                        "http_error",
                        f"Gemini returned HTTP {response.status_code}",
                    )
                    # Retry transient 5xx / 429
                    if response.status_code in {429, 500, 502, 503, 504} and attempt < self.max_attempts:
                        time.sleep(0.05 * attempt)
                        continue
                    raise last_error

                try:
                    data = response.json()
                except ValueError as exc:
                    raise ProviderError("empty_response", "Gemini returned invalid JSON") from exc

                text = self._extract_text(data)
                if not text:
                    raise ProviderError("empty_response", "Gemini returned an empty completion")

                usage = data.get("usageMetadata") if isinstance(data, dict) else None
                input_tokens = 0
                output_tokens = 0
                if isinstance(usage, dict):
                    input_tokens = int(usage.get("promptTokenCount") or 0)
                    output_tokens = int(usage.get("candidatesTokenCount") or 0)

                return CompletionResult(
                    text=text,
                    provider="gemini",
                    model=chosen_model,
                    status="ok",
                    input_tokens=input_tokens,
                    output_tokens=output_tokens,
                )

            raise last_error or ProviderError("http_error", "Gemini request failed")
        finally:
            if owns_client:
                client.close()

    @staticmethod
    def _to_gemini_contents(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        contents: list[dict[str, Any]] = []
        for message in messages:
            role = str(message.get("role") or "user")
            content = str(message.get("content") or "")
            if role in {"system", "developer"}:
                gemini_role = "user"
                content = f"[{role}] {content}"
            elif role == "assistant":
                gemini_role = "model"
            else:
                gemini_role = "user"
            contents.append({
                "role": gemini_role,
                "parts": [{"text": content}],
            })
        return contents

    @staticmethod
    def _extract_text(data: Any) -> str:
        if not isinstance(data, dict):
            return ""
        candidates = data.get("candidates")
        if not isinstance(candidates, list) or not candidates:
            return ""
        first = candidates[0]
        if not isinstance(first, dict):
            return ""
        content = first.get("content")
        if not isinstance(content, dict):
            return ""
        parts = content.get("parts")
        if not isinstance(parts, list):
            return ""
        chunks: list[str] = []
        for part in parts:
            if isinstance(part, dict) and isinstance(part.get("text"), str):
                chunks.append(part["text"])
        return "".join(chunks).strip()
