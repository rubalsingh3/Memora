from __future__ import annotations

from typing import Any

import httpx

from backend.app.providers.base import CompletionResult, ProviderError


class OllamaProvider:
    def __init__(
        self,
        *,
        base_url: str,
        model: str,
        timeout_ms: int = 45000,
        reasoning_effort: str = "low",
        client: httpx.Client | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.timeout_ms = timeout_ms
        self.reasoning_effort = reasoning_effort
        self._client = client

    def _endpoint(self) -> str:
        return f"{self.base_url}/chat/completions"

    def complete(self, messages: list[dict[str, Any]], *, model: str | None = None) -> CompletionResult:
        chosen_model = model or self.model
        payload: dict[str, Any] = {
            "model": chosen_model,
            "messages": messages,
            "stream": False,
            "reasoning_effort": self.reasoning_effort,
        }
        timeout = httpx.Timeout(self.timeout_ms / 1000.0)
        owns_client = self._client is None
        client = self._client or httpx.Client(timeout=timeout)
        try:
            try:
                response = client.post(self._endpoint(), json=payload)
            except httpx.TimeoutException as exc:
                raise ProviderError("timeout", "Ollama request timed out") from exc
            except httpx.HTTPError as exc:
                raise ProviderError("connection_error", f"Ollama connection failed: {exc}") from exc

            if response.status_code >= 400:
                raise ProviderError(
                    "http_error",
                    f"Ollama returned HTTP {response.status_code}",
                )

            try:
                data = response.json()
            except ValueError as exc:
                raise ProviderError("empty_response", "Ollama returned invalid JSON") from exc

            text = self._extract_text(data)
            if not text:
                raise ProviderError("empty_response", "Ollama returned an empty completion")

            usage = data.get("usage") if isinstance(data, dict) else None
            input_tokens = 0
            output_tokens = 0
            if isinstance(usage, dict):
                input_tokens = int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0)
                output_tokens = int(usage.get("completion_tokens") or usage.get("output_tokens") or 0)

            return CompletionResult(
                text=text,
                provider="ollama",
                model=chosen_model,
                status="ok",
                input_tokens=input_tokens,
                output_tokens=output_tokens,
            )
        finally:
            if owns_client:
                client.close()

    @staticmethod
    def _extract_text(data: Any) -> str:
        if not isinstance(data, dict):
            return ""
        choices = data.get("choices")
        if isinstance(choices, list) and choices:
            first = choices[0]
            if isinstance(first, dict):
                message = first.get("message")
                if isinstance(message, dict):
                    content = message.get("content")
                    if isinstance(content, str):
                        return content.strip()
                text = first.get("text")
                if isinstance(text, str):
                    return text.strip()
        return ""
