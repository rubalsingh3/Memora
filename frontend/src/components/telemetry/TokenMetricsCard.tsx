"use client";

import type {
  HealthResponse,
  SessionCreateResponse,
  TokenMetrics,
} from "@/lib/types";

interface TokenMetricsCardProps {
  metrics: TokenMetrics | null;
  health: HealthResponse | null;
  session: SessionCreateResponse | null;
  providerStatus?: string | null;
}

export function TokenMetricsCard({
  metrics,
  health,
  session,
  providerStatus,
}: TokenMetricsCardProps) {
  const baseline = metrics?.baseline_tokens ?? 0;
  const optimized = metrics?.optimized_tokens ?? 0;
  const saved = metrics?.saved_tokens ?? 0;
  const savedPct = metrics?.saved_pct ?? 0;

  return (
    <section
      style={{
        border: "1px solid #2a2f3a",
        borderRadius: 10,
        padding: 16,
        backgroundColor: "#11151c",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 16, color: "#e6edf3" }}>
          Token Telemetry
        </h2>
        <span
          style={{
            fontSize: 12,
            padding: "2px 8px",
            borderRadius: 999,
            backgroundColor: health?.status === "ok" ? "#132a1c" : "#2a1b18",
            color: health?.status === "ok" ? "#7ee787" : "#f85149",
            border: "1px solid #2a2f3a",
          }}
        >
          API: {health?.status ?? "checking"}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 10,
        }}
      >
        <div
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#0b0e14",
            border: "1px solid #222733",
          }}
        >
          <div style={{ fontSize: 11, color: "#9aa4b2" }}>Baseline Tokens</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#e6edf3" }}>
            {baseline}
          </div>
        </div>
        <div
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#0b0e14",
            border: "1px solid #222733",
          }}
        >
          <div style={{ fontSize: 11, color: "#9aa4b2" }}>Optimized Tokens</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#7cc4fa" }}>
            {optimized}
          </div>
        </div>
        <div
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#0b0e14",
            border: "1px solid #222733",
          }}
        >
          <div style={{ fontSize: 11, color: "#9aa4b2" }}>Tokens Saved</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#7ee787" }}>
            {saved}
          </div>
        </div>
        <div
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: "#0b0e14",
            border: "1px solid #222733",
          }}
        >
          <div style={{ fontSize: 11, color: "#9aa4b2" }}>Savings %</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#7ee787" }}>
            {savedPct.toFixed(1)}%
          </div>
        </div>
      </div>

      <div style={{ fontSize: 12, color: "#9aa4b2", lineHeight: 1.5 }}>
        <div>
          Session:{" "}
          <code style={{ color: "#e6edf3" }}>
            {session?.session_id ? `${session.session_id.slice(0, 12)}...` : "none"}
          </code>
        </div>
        {health && (
          <div>
            Backend: <strong>{health.main_provider}</strong> ({health.main_model}) ·
            Persistence: <strong>{health.persistence}</strong>
          </div>
        )}
        {providerStatus && (
          <div>
            Last Provider Status: <strong>{providerStatus}</strong>
          </div>
        )}
      </div>
    </section>
  );
}
