import type {
  ChatRequestPayload,
  ChatResponsePayload,
  HealthResponse,
  SessionCreateResponse,
} from "./types";

const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000";

export class MemoraApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "MemoraApiError";
    this.status = status;
    this.details = details;
  }
}

function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_MEMORA_API_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, "");
}

function buildUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

async function parseErrorBody(res: Response): Promise<{ message: string; details: unknown }> {
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const data: unknown = await res.json();
      if (typeof data === "object" && data !== null) {
        const record = data as Record<string, unknown>;
        const detail =
          typeof record.detail === "string"
            ? record.detail
            : typeof record.message === "string"
              ? record.message
              : typeof record.error === "string"
                ? record.error
                : null;
        if (detail) {
          return { message: detail, details: data };
        }
      }
      return { message: `Request failed with status ${res.status}`, details: data };
    } catch {
      // Fall through to text parsing
    }
  }

  try {
    const text = await res.text();
    return {
      message: text.trim() || `Request failed with status ${res.status}`,
      details: text,
    };
  } catch {
    return { message: `Request failed with status ${res.status}`, details: null };
  }
}

async function requestJson<TResponse>(
  path: string,
  init: RequestInit & { sessionToken?: string | null } = {}
): Promise<TResponse> {
  const { sessionToken, headers: customHeaders, ...restInit } = init;
  const headers = new Headers(customHeaders);

  if (restInit.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (sessionToken) {
    headers.set("X-Session-Token", sessionToken);
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path), {
      ...restInit,
      headers,
      cache: "no-store",
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Network error";
    throw new MemoraApiError(
      `Unable to reach Memora API at ${getApiBaseUrl()} (${detail})`,
      0,
      err
    );
  }

  if (!res.ok) {
    const parsed = await parseErrorBody(res);
    throw new MemoraApiError(
      `Memora API error (${res.status}): ${parsed.message}`,
      res.status,
      parsed.details
    );
  }

  if (res.status === 204) {
    return undefined as TResponse;
  }

  return (await res.json()) as TResponse;
}

export async function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/v1/health", { method: "GET" });
}

export async function createSession(
  payload: Record<string, unknown> = {}
): Promise<SessionCreateResponse> {
  return requestJson<SessionCreateResponse>("/v1/sessions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function sendChatMessage(
  payload: ChatRequestPayload,
  sessionToken?: string | null
): Promise<ChatResponsePayload> {
  return requestJson<ChatResponsePayload>("/v1/chat/completions", {
    method: "POST",
    body: JSON.stringify(payload),
    sessionToken,
  });
}