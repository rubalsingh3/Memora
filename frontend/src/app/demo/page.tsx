"use client";

import { useState, type FormEvent } from "react";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { ChatTranscript } from "@/components/chat/ChatTranscript";
import { PruningDecisionsTable } from "@/components/telemetry/PruningDecisionsTable";
import { TokenMetricsCard } from "@/components/telemetry/TokenMetricsCard";
import { useMemoraChat } from "@/hooks/useMemoraChat";
import type { ContextItem, RoleType } from "@/lib/types";

const SAMPLE_CONTEXT_ITEMS: Array<{ role: RoleType; content: string }> = [
  {
    role: "system",
    content:
      "You are Memora, an assistant that answers accurately while minimizing wasted context tokens.",
  },
  {
    role: "tool",
    content:
      "Verbose debug log #1: [2026-12-07T10:00:01Z] heartbeat ok; [2026-12-07T10:00:02Z] heartbeat ok; [2026-12-07T10:00:03Z] heartbeat ok; [2026-12-07T10:00:04Z] heartbeat ok.",
  },
  {
    role: "user",
    content:
      "Earlier note: The target release tag for Phase 6 is v0.1.0 and API keys must stay in React state.",
  },
];

const ROLES: RoleType[] = ["system", "developer", "user", "assistant", "tool"];

export default function DemoPage() {
  const {
    health,
    session,
    messages,
    contextItems,
    latestResponse,
    latestMetrics,
    latestDecisions,
    isSending,
    error,
    addContextItem,
    removeContextItem,
    clearContextItems,
    setContextItems,
    sendMessage,
    clearError,
  } = useMemoraChat({ initialLabel: "Phase 6 Context Demo" });

  const [role, setRole] = useState<RoleType>("tool");
  const [content, setContent] = useState("");

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    addContextItem(role, content);
    setContent("");
  }

  function loadPreset() {
    const base = Date.now();
    const items: ContextItem[] = SAMPLE_CONTEXT_ITEMS.map((item, idx) => ({
      id: `preset-${base}-${idx + 1}`,
      role: item.role,
      content: item.content,
    }));
    setContextItems(items);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 24 }}>Context & Pruning Demo</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "#9aa4b2" }}>
          Attach context items with explicit roles, send a prompt, and inspect
          which items Memora keeps, compresses, or drops.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            border: "1px solid #7f2326",
            backgroundColor: "#2a1215",
            color: "#ffa198",
            borderRadius: 10,
            padding: "12px 14px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 13,
          }}
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={clearError}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              border: "1px solid #7f2326",
              backgroundColor: "transparent",
              color: "#ffa198",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1.4fr)",
          gap: 20,
          alignItems: "start",
        }}
      >
        <section
          style={{
            border: "1px solid #2a2f3a",
            borderRadius: 10,
            padding: 16,
            backgroundColor: "#11151c",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <h2 style={{ margin: 0, fontSize: 16 }}>
              Context Items ({contextItems.length})
            </h2>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={loadPreset}
                style={{
                  padding: "6px 10px",
                  borderRadius: 7,
                  border: "1px solid #2a2f3a",
                  backgroundColor: "#172030",
                  color: "#7cc4fa",
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                Load Sample Items
              </button>
              <button
                type="button"
                onClick={clearContextItems}
                style={{
                  padding: "6px 10px",
                  borderRadius: 7,
                  border: "1px solid #2a2f3a",
                  backgroundColor: "#161b24",
                  color: "#c9d1d9",
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                Clear All
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAdd}
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <label
                htmlFor="ctx-role"
                style={{ fontSize: 12, color: "#9aa4b2" }}
              >
                Role:
              </label>
              <select
                id="ctx-role"
                value={role}
                onChange={(e) => setRole(e.target.value as RoleType)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 7,
                  border: "1px solid #2a2f3a",
                  backgroundColor: "#0b0e14",
                  color: "#e6edf3",
                  fontSize: 13,
                }}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              placeholder="Paste a context chunk, tool output, or prior note..."
              style={{
                width: "100%",
                borderRadius: 8,
                border: "1px solid #2a2f3a",
                backgroundColor: "#0b0e14",
                color: "#e6edf3",
                padding: 10,
                fontSize: 13,
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
            />

            <button
              type="submit"
              style={{
                alignSelf: "flex-start",
                padding: "7px 14px",
                borderRadius: 8,
                border: "none",
                backgroundColor: "#2f81f7",
                color: "#fff",
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Add Context Item
            </button>
          </form>

          {contextItems.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {contextItems.map((item) => (
                <div
                  key={item.id}
                  style={{
                    border: "1px solid #222733",
                    borderRadius: 8,
                    padding: 10,
                    backgroundColor: "#0b0e14",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 12, minWidth: 0 }}>
                    <div>
                      <strong style={{ color: "#7cc4fa" }}>{item.role}</strong>{" "}
                      <span style={{ color: "#8b949e" }}>({item.id})</span>
                    </div>
                    <div
                      style={{
                        color: "#e6edf3",
                        marginTop: 4,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      {item.content}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeContextItem(item.id)}
                    style={{
                      alignSelf: "flex-start",
                      padding: "3px 8px",
                      borderRadius: 6,
                      border: "1px solid #2a2f3a",
                      backgroundColor: "transparent",
                      color: "#f85149",
                      cursor: "pointer",
                      fontSize: 11,
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          <ChatComposer
            onSend={(msg) => sendMessage(msg)}
            isSending={isSending}
            contextItemCount={contextItems.length}
            placeholder="Ask a question using the context items above..."
          />
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <TokenMetricsCard
            metrics={latestMetrics}
            health={health}
            session={session}
            providerStatus={latestResponse?.provider_status ?? null}
          />
          <PruningDecisionsTable decisions={latestDecisions} />
          <ChatTranscript messages={messages} isSending={isSending} />
        </div>
      </div>
    </div>
  );
}
