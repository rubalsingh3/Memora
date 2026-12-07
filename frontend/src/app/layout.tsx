import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Memora — Context Optimization & Chat",
  description:
    "Memora frontend workspace for context pruning telemetry, demo scenarios, and BYOK routing.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          backgroundColor: "#0b0e14",
          color: "#e6edf3",
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          minHeight: "100vh",
        }}
      >
        <header
          style={{
            borderBottom: "1px solid #1f2633",
            backgroundColor: "#11151c",
            padding: "12px 24px",
          }}
        >
          <div
            style={{
              maxWidth: 1280,
              margin: "0 auto",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <Link
              href="/"
              style={{
                color: "#e6edf3",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: 18,
                letterSpacing: "-0.01em",
              }}
            >
              Memora
            </Link>

            <nav style={{ display: "flex", gap: 18, fontSize: 14 }}>
              <Link
                href="/"
                style={{ color: "#c9d1d9", textDecoration: "none" }}
              >
                Chat & Telemetry
              </Link>
              <Link
                href="/demo"
                style={{ color: "#c9d1d9", textDecoration: "none" }}
              >
                Context Demo
              </Link>
              <Link
                href="/byok"
                style={{ color: "#c9d1d9", textDecoration: "none" }}
              >
                BYOK & Routing
              </Link>
            </nav>
          </div>
        </header>

        <main style={{ maxWidth: 1280, margin: "0 auto", padding: "24px" }}>
          {children}
        </main>
      </body>
    </html>
  );
}
