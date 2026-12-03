from __future__ import annotations

from dataclasses import dataclass


class ProviderError(Exception):
    def __init__(self, code: str, message: str) -> None:
        self.code = code
        self.message = message
        super().__init__(f"{code}: {message}")


@dataclass(frozen=True)
class CompletionResult:
    text: str
    provider: str
    model: str
    status: str
    input_tokens: int = 0
    output_tokens: int = 0
