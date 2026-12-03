from __future__ import annotations

import re
from dataclasses import dataclass

from backend.app.ai_pipeline.tokenizer import estimate_items_tokens, estimate_tokens
from backend.app.schemas import ContextItem, PruningDecision, TokenMetrics

PRIVILEGED_ROLES = frozenset({"system", "developer"})

_ERROR_RE = re.compile(
    r"\b(traceback|exception|error|failed|fatal|stack\s*trace)\b",
    re.IGNORECASE,
)
_PATH_RE = re.compile(
    r"([A-Za-z]:\\[^\s]+|/(?:[\w.-]+/)+[\w.-]+|\b[\w.-]+\.(py|ts|tsx|js|jsx|go|rs|java|sql|md|json|ya?ml)\b)",
    re.IGNORECASE,
)
_CONSTRAINT_RE = re.compile(
    r"\b(must|required|requirement|constraint|do not|don't|never|always|critical|important)\b",
    re.IGNORECASE,
)
_WHITESPACE_RE = re.compile(r"\s+")
_TOOL_SIG_RE = re.compile(r"^\s*(tool|function|call)\s*[:=]\s*([a-zA-Z0-9_./-]+)", re.IGNORECASE)

# Items above this estimated token count are candidates for COMPRESS (if not protected).
COMPRESS_TOKEN_THRESHOLD = 120
# Soft cap for compressed content (approx tokens * 4 chars).
COMPRESS_TARGET_CHARS = 280


@dataclass(frozen=True)
class OptimizationResult:
    items: list[ContextItem]
    messages: list[dict[str, str]]
    decisions: list[PruningDecision]
    metrics: TokenMetrics


def _normalize_content(text: str) -> str:
    return _WHITESPACE_RE.sub(" ", text.strip().lower())


def _tool_signature(text: str) -> str | None:
    match = _TOOL_SIG_RE.search(text)
    if match:
        return match.group(2).lower()
    return None


def _is_protected(item: ContextItem) -> tuple[bool, str]:
    if item.role in PRIVILEGED_ROLES:
        return True, "privileged role protected"
    content = item.content
    if _ERROR_RE.search(content):
        return True, "error/traceback content protected"
    if _PATH_RE.search(content):
        return True, "file path / artifact protected"
    if _CONSTRAINT_RE.search(content):
        return True, "constraint/requirement protected"
    return False, ""


def _compress_text(text: str) -> str:
    """Deterministically shrink verbose text while preserving head/tail signal."""
    collapsed = _WHITESPACE_RE.sub(" ", text.strip())
    if len(collapsed) <= COMPRESS_TARGET_CHARS:
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        if len(lines) <= 4:
            return collapsed
        kept = lines[:2] + ["…"] + lines[-1:]
        return " ".join(kept)

    head = collapsed[: COMPRESS_TARGET_CHARS // 2].rstrip()
    tail = collapsed[-(COMPRESS_TARGET_CHARS // 2) :].lstrip()
    return f"{head} … {tail}"


def _duplicate_key(item: ContextItem) -> str:
    sig = _tool_signature(item.content)
    if sig:
        return f"tool:{item.role}:{sig}"
    return f"content:{item.role}:{_normalize_content(item.content)}"


def optimize_context(
    items: list[ContextItem],
    message: str,
    *,
    compress_threshold: int = COMPRESS_TOKEN_THRESHOLD,
) -> OptimizationResult:
    """Apply deterministic KEEP / COMPRESS / DROP rules and return metrics."""
    baseline_item_tokens = estimate_items_tokens(
        [{"role": i.role, "content": i.content} for i in items]
    )
    message_tokens = estimate_tokens(message)
    baseline_tokens = baseline_item_tokens + message_tokens

    decisions: list[PruningDecision] = []
    kept: list[ContextItem] = []

    # First pass: collapse duplicates/retries. Prefer newer copy unless an older
    # protected item must be retained.
    seen_keys: dict[str, int] = {}
    drop_indexes: set[int] = set()
    for idx, item in enumerate(items):
        key = _duplicate_key(item)
        protected, _ = _is_protected(item)
        if key not in seen_keys:
            seen_keys[key] = idx
            continue

        prev = seen_keys[key]
        prev_protected, _ = _is_protected(items[prev])
        if protected:
            if not prev_protected:
                drop_indexes.add(prev)
                seen_keys[key] = idx
            # Both protected: keep both (do not DROP privileged/critical context).
        elif prev_protected:
            drop_indexes.add(idx)
        else:
            drop_indexes.add(prev)
            seen_keys[key] = idx

    for idx, item in enumerate(items):
        tokens_before = estimate_tokens(item.content)

        if idx in drop_indexes:
            decisions.append(
                PruningDecision(
                    item_id=item.id,
                    role=item.role,
                    action="DROP",
                    reason="duplicate/retry collapsed; newer occurrence retained",
                    tokens_before=tokens_before,
                    tokens_after=0,
                )
            )
            continue

        protected, protect_reason = _is_protected(item)
        if protected:
            decisions.append(
                PruningDecision(
                    item_id=item.id,
                    role=item.role,
                    action="KEEP",
                    reason=protect_reason,
                    tokens_before=tokens_before,
                    tokens_after=tokens_before,
                )
            )
            kept.append(item)
            continue

        if tokens_before >= compress_threshold:
            compressed = _compress_text(item.content)
            tokens_after = estimate_tokens(compressed)
            if tokens_after < tokens_before:
                decisions.append(
                    PruningDecision(
                        item_id=item.id,
                        role=item.role,
                        action="COMPRESS",
                        reason="verbose/redundant content compressed",
                        tokens_before=tokens_before,
                        tokens_after=tokens_after,
                    )
                )
                kept.append(
                    ContextItem(id=item.id, role=item.role, content=compressed)
                )
                continue

        decisions.append(
            PruningDecision(
                item_id=item.id,
                role=item.role,
                action="KEEP",
                reason="relevant non-redundant context",
                tokens_before=tokens_before,
                tokens_after=tokens_before,
            )
        )
        kept.append(item)

    optimized_item_tokens = estimate_items_tokens(
        [{"role": i.role, "content": i.content} for i in kept]
    )
    optimized_tokens = optimized_item_tokens + message_tokens
    saved_tokens = max(0, baseline_tokens - optimized_tokens)
    saved_pct = (
        round((saved_tokens / baseline_tokens) * 100.0, 4) if baseline_tokens > 0 else 0.0
    )

    messages = [{"role": i.role, "content": i.content} for i in kept]
    if message:
        messages.append({"role": "user", "content": message})

    metrics = TokenMetrics(
        baseline_tokens=baseline_tokens,
        optimized_tokens=optimized_tokens,
        saved_tokens=saved_tokens,
        saved_pct=saved_pct,
    )
    return OptimizationResult(
        items=kept,
        messages=messages,
        decisions=decisions,
        metrics=metrics,
    )
