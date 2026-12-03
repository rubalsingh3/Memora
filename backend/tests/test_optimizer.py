from backend.app.ai_pipeline.optimizer import optimize_context
from backend.app.ai_pipeline.tokenizer import estimate_tokens
from backend.app.schemas import ContextItem


def _item(item_id: str, role: str, content: str) -> ContextItem:
    return ContextItem(id=item_id, role=role, content=content)  # type: ignore[arg-type]


def test_keep_privileged_and_protected_items():
    items = [
        _item("s1", "system", "You are Memora. Follow all instructions carefully."),
        _item("e1", "assistant", "Traceback (most recent call last):\nError: boom"),
        _item("p1", "user", "Please open /src/app/main.py and review it"),
        _item("c1", "user", "You must never expose API keys in logs"),
    ]
    result = optimize_context(items, "continue")
    actions = {d.item_id: d.action for d in result.decisions}
    assert actions["s1"] == "KEEP"
    assert actions["e1"] == "KEEP"
    assert actions["p1"] == "KEEP"
    assert actions["c1"] == "KEEP"
    assert len(result.items) == 4


def test_drop_duplicate_and_retry_items():
    items = [
        _item("u1", "user", "Please summarize the release notes again."),
        _item("u2", "user", "Please summarize the release notes again."),
        _item("t1", "tool", "tool: search_docs\nresult one"),
        _item("t2", "tool", "tool: search_docs\nresult two retry"),
    ]
    result = optimize_context(items, "ok")
    actions = {d.item_id: d.action for d in result.decisions}
    assert actions["u1"] == "DROP"
    assert actions["u2"] == "KEEP"
    assert actions["t1"] == "DROP"
    assert actions["t2"] == "KEEP"
    assert [i.id for i in result.items] == ["u2", "t2"]


def test_compress_verbose_items_reduces_tokens():
    verbose = ("alpha beta gamma delta " * 80).strip()
    assert estimate_tokens(verbose) >= 120
    items = [_item("v1", "user", verbose)]
    result = optimize_context(items, "short question")
    assert len(result.decisions) == 1
    decision = result.decisions[0]
    assert decision.action == "COMPRESS"
    assert decision.tokens_after < decision.tokens_before
    assert result.items[0].content != verbose
    assert "…" in result.items[0].content


def test_token_metrics_are_consistent():
    items = [
        _item("a", "user", "hello world"),
        _item("b", "user", "hello world"),
    ]
    result = optimize_context(items, "next")
    metrics = result.metrics
    assert metrics.saved_tokens == max(0, metrics.baseline_tokens - metrics.optimized_tokens)
    if metrics.baseline_tokens > 0:
        expected_pct = round((metrics.saved_tokens / metrics.baseline_tokens) * 100.0, 4)
        assert metrics.saved_pct == expected_pct
    assert metrics.saved_tokens > 0
    assert metrics.optimized_tokens < metrics.baseline_tokens


def test_estimate_tokens_handles_empty_and_non_ascii():
    assert estimate_tokens("") == 0
    assert estimate_tokens(None) == 0  # type: ignore[arg-type]
    assert estimate_tokens("你好世界🚀") >= 1


def test_protected_duplicate_not_dropped_for_privileged():
    items = [
        _item("s1", "system", "Stay concise."),
        _item("s2", "system", "Stay concise."),
    ]
    result = optimize_context(items, "go")
    actions = {d.item_id: d.action for d in result.decisions}
    assert actions["s1"] == "KEEP"
    assert actions["s2"] == "KEEP"
    assert [i.id for i in result.items] == ["s1", "s2"]
