"use client";

import { useMemoraChat, type ProviderOption } from "@/hooks/useMemoraChat";

export default function ByokPage() {
  const {
    provider,
    model,
    apiKey,
    comparisonEnabled,
    setProvider,
    setModel,
    setApiKey,
    setComparisonEnabled,
    clearByokKey,
  } = useMemoraChat({ autoInit: false });

  return (
    <div
      style={{
        maxWidth: 680,
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <div>
        <h1 style={{ margin: 0, fontSize: 24 }}>BYOK & Provider Routing</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "#9aa4b2" }}>
          Configure provider override, model name, comparison mode, and your
          Bring-Your-Own-Key API key. API keys stay strictly in React memory
          and are never persisted to browser storage.
        </p>
      </div>

      <section
        style={{
          border: "1px solid #2a2f3a",
          borderRadius: 10,
          padding: 18,
          backgroundColor: "#11151c",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label htmlFor="provider-select" style={{ fontSize: 13, fontWeight: 600 }}>
            Provider Override
          </label>
          <select
            id="provider-select"
            value={provider ?? ""}
            onChange={(e) => {
              const val = e.target.value;
              setProvider(val ? (val as ProviderOption) : null);
            }}
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: "1px solid #2a2f3a",
              backgroundColor: "#0b0e14",
              color: "#e6edf3",
              fontSize: 14,
            }}
          >
            <option value="">Backend Default</option>
            <option value="ollama">ollama</option>
            <option value="gemini">gemini</option>
          </select>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label htmlFor="model-input" style={{ fontSize: 13, fontWeight: 600 }}>
            Model Override (optional)
          </label>
          <input
            id="model-input"
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="e.g., gemini-2.5-flash or llama3.2"
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: "1px solid #2a2f3a",
              backgroundColor: "#0b0e14",
              color: "#e6edf3",
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label htmlFor="api-key-input" style={{ fontSize: 13, fontWeight: 600 }}>
            BYOK API Key (Memory Only)
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="api-key-input"
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste API key (never saved to localStorage/cookies)"
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #2a2f3a",
                backgroundColor: "#0b0e14",
                color: "#e6edf3",
                fontSize: 14,
              }}
            />
            <button
              type="button"
              onClick={clearByokKey}
              style={{
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #2a2f3a",
                backgroundColor: "#1b2230",
                color: "#e6edf3",
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              Clear Key
            </button>
          </div>
          <span style={{ fontSize: 12, color: "#9aa4b2" }}>
            Current state: <strong>{apiKey.trim() ? "Key held in memory" : "Empty"}</strong>
          </span>
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={comparisonEnabled}
            onChange={(e) => setComparisonEnabled(e.target.checked)}
          />
          Enable baseline vs. pruned comparison (<code>comparison_enabled</code>)
        </label>
      </section>
    </div>
  );
}
