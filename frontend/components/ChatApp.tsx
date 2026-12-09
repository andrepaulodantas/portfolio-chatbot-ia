"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { copy, type Locale } from "../lib/i18n";
import { consumeSseBuffer, isSource } from "../lib/sse";
import { conversationTitle, newId } from "../lib/text";
import type { ChatMessage, Conversation, Health } from "../lib/types";
import { Composer } from "./Composer";
import { Sidebar } from "./Sidebar";
import { SourcesPanel } from "./SourcesPanel";
import { Transcript } from "./Transcript";

const STORAGE_KEY = "fonte.v1";

type Stored = {
  conversations: Conversation[];
  activeId: string | null;
};

export function ChatApp() {
  const [locale, setLocale] = useState<Locale>("pt");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthKnown, setHealthKnown] = useState(false);
  const [liveMode, setLiveMode] = useState<string | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const t = copy[locale];

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw) as Stored;
        if (Array.isArray(stored.conversations)) {
          setConversations(stored.conversations);
          setActiveId(stored.activeId ?? null);
          const active = stored.conversations.find((item) => item.id === stored.activeId);
          const lastAssistant = [...(active?.messages ?? [])]
            .reverse()
            .find((message) => message.role === "assistant");
          setSelectedId(lastAssistant?.id ?? null);
        }
      }
      const storedLocale = localStorage.getItem(`${STORAGE_KEY}.locale`);
      if (storedLocale === "en" || storedLocale === "pt") setLocale(storedLocale);
    } catch {
      /* keep the empty state */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const payload: Stored = { conversations, activeId };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    localStorage.setItem(`${STORAGE_KEY}.locale`, locale);
    document.documentElement.lang = locale === "pt" ? "pt" : "en";
  }, [hydrated, conversations, activeId, locale]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/health");
        const body: unknown = await response.json();
        if (cancelled) return;
        if (isHealth(body)) setHealth(body);
        else setHealth(null);
      } catch {
        if (!cancelled) setHealth(null);
      } finally {
        if (!cancelled) setHealthKnown(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ordered = useMemo(
    () => [...conversations].sort((a, b) => b.updatedAt - a.updatedAt),
    [conversations],
  );
  const active = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const selected =
    active?.messages.find((message) => message.id === selectedId && message.role === "assistant") ??
    [...(active?.messages ?? [])].reverse().find((message) => message.role === "assistant") ??
    null;
  const sources = selected?.sources ?? [];

  const modeLabel = modeText(t, health, healthKnown, liveMode);

  function patchAssistant(convoId: string, messageId: string, update: (message: ChatMessage) => ChatMessage) {
    setConversations((current) =>
      current.map((conversation) => {
        if (conversation.id !== convoId) return conversation;
        return {
          ...conversation,
          messages: conversation.messages.map((message) =>
            message.id === messageId ? update(message) : message,
          ),
        };
      }),
    );
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const strings = copy[locale];
    const now = Date.now();
    const userMessage: ChatMessage = { id: newId(), role: "user", content: question };
    const assistantId = newId();
    const assistant: ChatMessage = { id: assistantId, role: "assistant", content: "", sources: [] };

    const existing = activeId
      ? conversations.find((conversation) => conversation.id === activeId)
      : undefined;
    const convoId = existing && activeId ? activeId : newId();
    const history = existing && activeId ? existing.messages : [];
    const nextConversation: Conversation = {
      id: convoId,
      title:
        history.length === 0 ? conversationTitle(question) : (existing?.title ?? conversationTitle(question)),
      updatedAt: now,
      messages: [...history, userMessage, assistant],
    };
    setConversations((current) => {
      const rest = current.filter((conversation) => conversation.id !== convoId);
      return [nextConversation, ...rest].slice(0, 30);
    });
    setActiveId(convoId);
    setSelectedId(assistantId);
    setDraft("");
    setSourcesOpen(false);
    setBusy(true);

    const prior = [...history, userMessage]
      .filter((message) => message.content.trim())
      .slice(-12)
      .map((message) => ({ role: message.role, content: message.content }));

    const controller = new AbortController();
    abortRef.current = controller;
    const targetId = convoId;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: prior, top_k: 3 }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error("bad status");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const apply = (eventName: string, data: unknown) => {
        if (eventName === "sources" && Array.isArray(data)) {
          const nextSources = data.filter(isSource);
          patchAssistant(targetId, assistantId, (message) => ({ ...message, sources: nextSources }));
        } else if (eventName === "token" && isRecord(data) && typeof data.text === "string") {
          const piece = data.text;
          patchAssistant(targetId, assistantId, (message) => ({
            ...message,
            content: message.content + piece,
          }));
        } else if (eventName === "done" && isRecord(data) && typeof data.mode === "string") {
          setLiveMode(data.mode);
        }
      };
      while (true) {
        const step = await reader.read();
        if (step.done) break;
        buffer += decoder.decode(step.value, { stream: true });
        buffer = consumeSseBuffer(buffer, (event) => apply(event.event, event.data));
      }
      if (buffer.trim()) {
        consumeSseBuffer(`${buffer}\n\n`, (event) => apply(event.event, event.data));
      }
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === "AbortError";
      patchAssistant(targetId, assistantId, (message) => ({
        ...message,
        content: message.content || (aborted ? strings.stopped : strings.error),
      }));
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  return (
    <div className="h-dvh bg-desk p-3 text-ink">
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-desk">
        <div className="h-1 shrink-0 bg-copper" />
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_320px]">
          <Sidebar
            t={t}
            conversations={ordered}
            activeId={activeId}
            onNew={() => {
              if (busy) return;
              setActiveId(null);
              setSelectedId(null);
              setDraft("");
            }}
            onClear={() => {
              if (busy) return;
              setConversations([]);
              setActiveId(null);
              setSelectedId(null);
            }}
            onSelect={(id) => {
              setActiveId(id);
              const conversation = conversations.find((item) => item.id === id);
              const last = [...(conversation?.messages ?? [])]
                .reverse()
                .find((message) => message.role === "assistant");
              setSelectedId(last?.id ?? null);
              setSourcesOpen(false);
            }}
          />
          <section className="flex min-h-0 min-w-0 flex-col">
            <header className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-xl leading-none sm:text-2xl">
                  {active?.title ?? t.emptyTitle}
                </p>
                <p className="mt-1 text-xs text-muted" data-testid="corpus">
                  {health
                    ? `${health.retriever} · ${health.documents} ${t.documents} · ${health.chunks} ${t.blocks}`
                    : t.mark}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="rounded-full border border-line px-3 py-1 text-xs xl:hidden"
                  onClick={() => setSourcesOpen((open) => !open)}
                >
                  {sourcesOpen ? t.closeSources : t.openSources}
                </button>
                <span
                  data-testid="mode"
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${health || liveMode ? "bg-moss" : "bg-copper"}`}
                  />
                  {modeLabel}
                </span>
                <div className="flex overflow-hidden rounded-full border border-line text-xs">
                  <button
                    type="button"
                    data-testid="locale-pt"
                    onClick={() => setLocale("pt")}
                    className={`px-2.5 py-1 ${locale === "pt" ? "bg-indigo text-cream" : "bg-white text-muted"}`}
                  >
                    PT
                  </button>
                  <button
                    type="button"
                    data-testid="locale-en"
                    onClick={() => setLocale("en")}
                    className={`px-2.5 py-1 ${locale === "en" ? "bg-indigo text-cream" : "bg-white text-muted"}`}
                  >
                    EN
                  </button>
                </div>
              </div>
            </header>
            <Transcript
              t={t}
              messages={active?.messages ?? []}
              busy={busy}
              selectedId={selected?.id ?? null}
              suggestions={t.suggestions}
              onSuggest={(suggestion) => void send(suggestion)}
              onSelect={setSelectedId}
            />
            <Composer
              t={t}
              value={draft}
              busy={busy}
              onChange={setDraft}
              onSend={() => void send(draft)}
              onStop={() => abortRef.current?.abort()}
            />
          </section>
          <SourcesPanel t={t} sources={sources} open={sourcesOpen} onClose={() => setSourcesOpen(false)} />
        </div>
      </div>
    </div>
  );
}

function modeText(
  t: (typeof copy)["pt"],
  health: Health | null,
  healthKnown: boolean,
  liveMode: string | null,
): string {
  const mode = liveMode || health?.mode || "";
  if (!healthKnown && !liveMode) return "…";
  if (!mode) return t.offline;
  if (mode === "mock") return t.mock;
  if (mode === "mock-fallback") return t.fallback;
  if (mode === "llm") return health?.model ? `${t.llm} · ${health.model}` : t.llm;
  return mode;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isHealth(value: unknown): value is Health {
  if (!isRecord(value)) return false;
  return (
    value.status === "ok" &&
    typeof value.mode === "string" &&
    typeof value.retriever === "string" &&
    typeof value.documents === "number" &&
    typeof value.chunks === "number"
  );
}
