"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createSession,
  fetchHealth,
  sendChatMessage,
} from "@/lib/apiClient";
import type {
  ChatResponsePayload,
  ContextItem,
  HealthResponse,
  PruningDecision,
  RoleType,
  SessionCreateResponse,
  TokenMetrics,
} from "@/lib/types";

export interface ChatTurnMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: string;
  provider?: string;
  model?: string;
  providerStatus?: string;
  metrics?: TokenMetrics;
  decisions?: PruningDecision[];
}

export type ProviderOption = "ollama" | "gemini";

export interface UseMemoraChatOptions {
  autoInit?: boolean;
  initialLabel?: string;
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useMemoraChat(options: UseMemoraChatOptions = {}) {
  const { autoInit = true, initialLabel = "Phase 6 Session" } = options;

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [session, setSession] = useState<SessionCreateResponse | null>(null);
  const [messages, setMessages] = useState<ChatTurnMessage[]>([]);
  const [contextItems, setContextItems] = useState<ContextItem[]>([]);
  const [latestResponse, setLatestResponse] =
    useState<ChatResponsePayload | null>(null);
  const [latestMetrics, setLatestMetrics] = useState<TokenMetrics | null>(null);
  const [latestDecisions, setLatestDecisions] = useState<PruningDecision[]>(
    []
  );

  // Ephemeral BYOK & routing config (strictly in React memory; never persisted)
  const [provider, setProvider] = useState<ProviderOption | null>(null);
  const [model, setModel] = useState<string>("");
  const [apiKey, setApiKey] = useState<string>("");
  const [comparisonEnabled, setComparisonEnabled] = useState<boolean>(false);

  const [isInitializing, setIsInitializing] = useState<boolean>(autoInit);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshHealth = useCallback(async (): Promise<HealthResponse | null> => {
    try {
      const h = await fetchHealth();
      setHealth(h);
      return h;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to check backend health.";
      setError(msg);
      return null;
    }
  }, []);

  const startNewSession = useCallback(
    async (label?: string): Promise<SessionCreateResponse | null> => {
      setIsInitializing(true);
      setError(null);
      try {
        const created = await createSession({
          label: label?.trim() || initialLabel,
        });
        setSession(created);
        setMessages([]);
        setLatestResponse(null);
        setLatestMetrics(null);
        setLatestDecisions([]);
        return created;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to create session.";
        setError(msg);
        return null;
      } finally {
        setIsInitializing(false);
      }
    },
    [initialLabel]
  );

  useEffect(() => {
    if (!autoInit) {
      return;
    }

    let active = true;

    async function bootstrap() {
      const [healthResult, sessionResult] = await Promise.allSettled([
        fetchHealth(),
        createSession({ label: initialLabel }),
      ]);

      if (!active) return;

      let nextError: string | null = null;

      if (healthResult.status === "fulfilled") {
        setHealth(healthResult.value);
      } else {
        nextError =
          healthResult.reason instanceof Error
            ? healthResult.reason.message
            : "Failed to reach backend health endpoint.";
      }

      if (sessionResult.status === "fulfilled") {
        setSession(sessionResult.value);
      } else if (!nextError) {
        nextError =
          sessionResult.reason instanceof Error
            ? sessionResult.reason.message
            : "Failed to initialize Memora session.";
      }

      setError(nextError);
      setIsInitializing(false);
    }

    void bootstrap();

    return () => {
      active = false;
    };
  }, [autoInit, initialLabel]);

  const addContextItem = useCallback((role: RoleType, content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const item: ContextItem = {
      id: createId("ctx"),
      role,
      content: trimmed,
    };
    setContextItems((prev) => [...prev, item]);
  }, []);

  const removeContextItem = useCallback((id: string) => {
    setContextItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearContextItems = useCallback(() => {
    setContextItems([]);
  }, []);

  const clearByokKey = useCallback(() => {
    setApiKey("");
  }, []);

  const sendMessage = useCallback(
    async (
      rawMessage: string,
      overrideItems?: ContextItem[]
    ): Promise<ChatResponsePayload | null> => {
      const message = rawMessage.trim();
      if (!message || isSending) return null;

      setError(null);
      setIsSending(true);

      let activeSession = session;
      if (!activeSession) {
        activeSession = await startNewSession(initialLabel);
        if (!activeSession) {
          setIsSending(false);
          return null;
        }
      }

      const userTurn: ChatTurnMessage = {
        id: createId("msg"),
        role: "user",
        content: message,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userTurn]);

      const itemsToSend =
        overrideItems !== undefined
          ? overrideItems
          : contextItems.length > 0
            ? contextItems
            : undefined;

      const trimmedModel = model.trim();
      const trimmedApiKey = apiKey.trim();

      try {
        const response = await sendChatMessage(
          {
            session_id: activeSession.session_id,
            message,
            items: itemsToSend,
            provider,
            model: trimmedModel ? trimmedModel : null,
            api_key: trimmedApiKey ? trimmedApiKey : null,
            comparison_enabled: comparisonEnabled,
          },
          activeSession.session_token
        );

        setLatestResponse(response);
        setLatestMetrics(response.metrics);
        setLatestDecisions(response.decisions ?? []);

        const assistantTurn: ChatTurnMessage = {
          id: createId("msg"),
          role: "assistant",
          content:
            response.answer ??
            "[No text answer returned; inspect pruning decisions & telemetry.]",
          createdAt: new Date().toISOString(),
          provider: response.provider,
          model: response.model,
          providerStatus: response.provider_status,
          metrics: response.metrics,
          decisions: response.decisions,
        };
        setMessages((prev) => [...prev, assistantTurn]);
        return response;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to send chat message.";
        setError(msg);
        return null;
      } finally {
        setIsSending(false);
      }
    },
    [
      apiKey,
      comparisonEnabled,
      contextItems,
      initialLabel,
      isSending,
      model,
      provider,
      session,
      startNewSession,
    ]
  );

  return {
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
    comparisonEnabled,
    isInitializing,
    isSending,
    error,
    setProvider,
    setModel,
    setApiKey,
    setComparisonEnabled,
    clearByokKey,
    refreshHealth,
    startNewSession,
    addContextItem,
    removeContextItem,
    clearContextItems,
    setContextItems,
    sendMessage,
    clearError: () => setError(null),
  };
}