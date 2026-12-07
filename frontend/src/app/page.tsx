"use client";

import { ChatComposer } from "@/components/chat/ChatComposer";
import { ChatTranscript } from "@/components/chat/ChatTranscript";
import { PruningDecisionsTable } from "@/components/telemetry/PruningDecisionsTable";
import { TokenMetricsCard } from "@/components/telemetry/TokenMetricsCard";
import { useMemoraChat } from "@/hooks/useMemoraChat";

export default function HomePage() {
  const {
    health,
    session,
    messages,
    contextItems,
    latestResponse,
    latestMetrics,
    latestDecisions,
    provider,
    model,
    apiKey,
    isInitializing,
    isSending,
    error,
    sendMessage,
    startNewSession,
    refreshHealth,
    clearError,
  } = useMemoraChat();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 24 }}>Memora Workspace</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#9aa4b2" }}>
            Active routing: <strong>{provider ?? "default"}</strong>
            {model ? ` · ${model}` : ""} · BYOK key in memory:{" "}
            <strong>{apiKey.trim() ? "yes" : "no"}</strong>
          </p>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            onClick={() => void refreshHealth()}
            style={{
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid #2a2f3a",
              backgroundColor: "#161b24",
              color: "#e6edf3",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            Refresh Health
          </button>
          <button
            type="button"
            onClick={() => void startNewSession()}
            disabled={isInitializing || isSending}
            style={{
              padding: "7px 12px",
              borderRadius: 8,
              border: "1px solid #2a2f3a",
              backgroundColor: "#1f2937",
              color: "#e6edf3",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            {isInitializing ? "Starting..." : "New Session"}
          </button>
        </div>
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
            gap: 12,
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
          gridTemplateColumns: "minmax(0, 1.6fr) minmax(320px, 1fr)",
          gap: 20,
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <ChatTranscript messages={messages} isSending={isSending} />
          <ChatComposer
            onSend={(msg) => sendMessage(msg)}
            isSending={isSending}
            disabled={isInitializing}
            contextItemCount={contextItems.length}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <TokenMetricsCard
            metrics={latestMetrics}
            health={health}
            session={session}
            providerStatus={latestResponse?.provider_status ?? null}
          />
          <PruningDecisionsTable decisions={latestDecisions} />
        </div>
      </div>
    </div>
  );
}
