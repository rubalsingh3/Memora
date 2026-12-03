from __future__ import annotations

from typing import Iterable, Mapping


def estimate_tokens(text: str | None) -> int:
    """Deterministic, fast token estimate that never fails on empty/non-ASCII input.

    Uses a chars/4 heuristic with a small overhead so short strings still count.
    """
    if not text:
        return 0
    # Encode via UTF-8 length so multi-byte characters are accounted for consistently.
    size = len(text.encode("utf-8", errors="ignore"))
    if size == 0:
        return 0
    return max(1, (size + 3) // 4)


def estimate_messages_tokens(messages: Iterable[Mapping[str, object]] | None) -> int:
    if not messages:
        return 0
    total = 0
    for message in messages:
        role = str(message.get("role") or "")
        content = str(message.get("content") or "")
        # Per-message framing overhead (~4 tokens) mirrors common chat estimators.
        total += 4 + estimate_tokens(role) + estimate_tokens(content)
    return total


def estimate_items_tokens(items: Iterable[Mapping[str, object]] | None) -> int:
    if not items:
        return 0
    total = 0
    for item in items:
        role = str(item.get("role") or "")
        content = str(item.get("content") or "")
        total += 4 + estimate_tokens(role) + estimate_tokens(content)
    return total
