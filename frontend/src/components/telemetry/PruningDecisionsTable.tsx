"use client";

import type { DecisionAction, PruningDecision } from "@/lib/types";

interface PruningDecisionsTableProps {
  decisions: PruningDecision[];
}

function getActionStyle(action: DecisionAction): {
  bg: string;
  fg: string;
} {
  switch (action) {
    case "KEEP":
      return { bg: "#132a1c", fg: "#7ee787" };
    case "COMPRESS":
      return { bg: "#2b2310", fg: "#e3b341" };
    case "DROP":
      return { bg: "#2e1518", fg: "#f85149" };
  }
}

export function PruningDecisionsTable({
  decisions,
}: PruningDecisionsTableProps) {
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
      <h2 style={{ margin: 0, fontSize: 16, color: "#e6edf3" }}>
        Pruning Decisions ({decisions.length})
      </h2>

      {decisions.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: "#9aa4b2" }}>
          No pruning decisions recorded yet. Send a chat turn with context items
          to inspect KEEP / COMPRESS / DROP actions.
        </p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 13,
              color: "#e6edf3",
            }}
          >
            <thead>
              <tr
                style={{
                  borderBottom: "1px solid #2a2f3a",
                  color: "#9aa4b2",
                  textAlign: "left",
                }}
              >
                <th style={{ padding: "8px 6px" }}>Item</th>
                <th style={{ padding: "8px 6px" }}>Role</th>
                <th style={{ padding: "8px 6px" }}>Action</th>
                <th style={{ padding: "8px 6px" }}>Tokens</th>
                <th style={{ padding: "8px 6px" }}>Reason</th>
              </tr>
            </thead>
            <tbody>
              {decisions.map((d) => {
                const badge = getActionStyle(d.action);
                return (
                  <tr
                    key={d.item_id}
                    style={{ borderBottom: "1px solid #1d222c" }}
                  >
                    <td style={{ padding: "8px 6px" }}>
                      <code>{d.item_id}</code>
                    </td>
                    <td style={{ padding: "8px 6px" }}>{d.role}</td>
                    <td style={{ padding: "8px 6px" }}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "2px 8px",
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 700,
                          backgroundColor: badge.bg,
                          color: badge.fg,
                        }}
                      >
                        {d.action}
                      </span>
                    </td>
                    <td style={{ padding: "8px 6px", whiteSpace: "nowrap" }}>
                      {d.tokens_before} → {d.tokens_after}
                    </td>
                    <td style={{ padding: "8px 6px", color: "#c9d1d9" }}>
                      {d.reason}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
