"use client";

import type { ChatTurnMessage } from "@/hooks/useMemoraChat";

interface ChatTranscriptProps {
  messages: ChatTurnMessage[];
  isSending: boolean;
}

export function ChatTranscript({ messages, isSending }: ChatTranscriptProps) {
  if (messages.length === 0 && !isSending) {
    return (
      <div
        style={{
          border: "1px solid #2a2f3a",
          borderRadius: 10,
          padding: 24,
          color: "#9aa4b2",
          backgroundColor: "#11151c",
        }}
      >
        <p style={{ margin: 0, fontWeight: 600, color: "#e6edf3" }}>
          No messages yet
        </p>
        <p style={{ margin: "6px 0 0", fontSize: 14 }}>
          Send a prompt below to test Memora context optimization and inspect
          pruning telemetry.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {messages.map((msg) => {
        const isUser = msg.role === "user";
        return (
          <div
            key={msg.id}
            style={{
              border: "1px solid #2a2f3a",
              borderRadius: 10,
              padding: 14,
              backgroundColor: isUser ? "#172030" : "#11151c",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                marginBottom: 8,
                fontSize: 12,
                color: "#9aa4b2",
              }}
            >
              <strong
                style={{
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: isUser ? "#7cc4fa" : "#7ee787",
                }}
              >
                {msg.role}
              </strong>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {msg.provider && (
                  <span>
                    Provider: <strong>{msg.provider}</strong>
                  </span>
                )}
                {msg.model && (
                  <span>
                    Model: <strong>{msg.model}</strong>
                  </span>
                )}
                {msg.metrics && (
                  <span style={{ color: "#7ee787" }}>
                    Saved {msg.metrics.saved_tokens} tok (
                    {msg.metrics.saved_pct.toFixed(1)}%)
                  </span>
                )}
              </div>
            </div>
            <div
              style={{
                whiteSpace: "pre-wrap",
                lineHeight: 1.5,
                color: "#e6edf3",
                fontSize: 14,
              }}
            >
              {msg.content}
            </div>
          </div>
        );
      })}

      {isSending && (
        <div
          style={{
            border: "1px dashed #3b4454",
            borderRadius: 10,
            padding: 14,
            color: "#9aa4b2",
            fontSize: 14,
          }}
        >
          Running Memora pipeline & waiting for response...
        </div>
      )}
    </div>
  );
}
