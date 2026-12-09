import { useEffect, useRef } from "react";

import type { Copy } from "../lib/i18n";
import type { ChatMessage } from "../lib/types";

type Props = {
  t: Copy;
  messages: ChatMessage[];
  busy: boolean;
  selectedId: string | null;
  suggestions: string[];
  onSuggest: (text: string) => void;
  onSelect: (id: string) => void;
};

export function Transcript({
  t,
  messages,
  busy,
  selectedId,
  suggestions,
  onSuggest,
  onSelect,
}: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  if (messages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <p className="font-serif text-3xl tracking-tight sm:text-4xl">{t.emptyTitle}</p>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted">{t.emptyBody}</p>
        <div className="mt-6 flex max-w-xl flex-wrap justify-center gap-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              data-testid="suggestion"
              onClick={() => onSuggest(suggestion)}
              className="rounded-full border border-line bg-white px-3 py-1.5 text-left text-sm text-ink hover:border-copper"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="scroll min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      <ol className="mx-auto flex max-w-3xl flex-col gap-5">
        {messages.map((message) => {
          const streaming = busy && message.role === "assistant" && message.id === selectedId;
          if (message.role === "user") {
            return (
              <li key={message.id} className="flex justify-end">
                <div className="max-w-[36rem] rounded-2xl rounded-br-md bg-indigo px-4 py-3 text-[15px] leading-relaxed text-cream">
                  <span className="sr-only">{t.you}: </span>
                  {message.content}
                </div>
              </li>
            );
          }
          const selected = message.id === selectedId;
          return (
            <li key={message.id}>
              <button
                type="button"
                onClick={() => onSelect(message.id)}
                className={`block max-w-[42rem] rounded-xl px-1 py-1 text-left ${
                  selected ? "" : "opacity-80 hover:opacity-100"
                }`}
              >
                <span className="text-[11px] uppercase tracking-[0.16em] text-muted">Fonte</span>
                <span
                  data-testid="assistant-body"
                  className="mt-1 block whitespace-pre-wrap font-serif text-[17px] leading-7"
                >
                  {message.content}
                  {streaming ? <span className="caret" /> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div ref={endRef} />
    </div>
  );
}
