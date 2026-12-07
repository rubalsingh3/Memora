"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";

interface ChatComposerProps {
  onSend: (message: string) => Promise<unknown>;
  isSending: boolean;
  disabled?: boolean;
  contextItemCount?: number;
  placeholder?: string;
}

export function ChatComposer({
  onSend,
  isSending,
  disabled = false,
  contextItemCount = 0,
  placeholder = "Type your prompt... (Enter to send, Shift+Enter for new line)",
}: ChatComposerProps) {
  const [draft, setDraft] = useState("");

  async function handleSubmit(e?: FormEvent) {
    if (e) e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isSending || disabled) return;
    setDraft("");
    await onSend(trimmed);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      style={{
        border: "1px solid #2a2f3a",
        borderRadius: 10,
        padding: 12,
        backgroundColor: "#11151c",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        rows={3}
        disabled={isSending || disabled}
        placeholder={placeholder}
        style={{
          width: "100%",
          resize: "vertical",
          borderRadius: 8,
          border: "1px solid #2a2f3a",
          backgroundColor: "#0b0e14",
          color: "#e6edf3",
          padding: 10,
          fontSize: 14,
          fontFamily: "inherit",
          boxSizing: "border-box",
        }}
      />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: 12, color: "#9aa4b2" }}>
          Attached context items:{" "}
          <strong style={{ color: "#e6edf3" }}>{contextItemCount}</strong>
        </span>
        <button
          type="submit"
          disabled={isSending || disabled || draft.trim().length === 0}
          style={{
            padding: "8px 16px",
            borderRadius: 8,
            border: "none",
            backgroundColor:
              isSending || disabled || draft.trim().length === 0
                ? "#2a2f3a"
                : "#2f81f7",
            color: "#ffffff",
            fontWeight: 600,
            cursor:
              isSending || disabled || draft.trim().length === 0
                ? "not-allowed"
                : "pointer",
          }}
        >
          {isSending ? "Sending..." : "Send"}
        </button>
      </div>
    </form>
  );
}
