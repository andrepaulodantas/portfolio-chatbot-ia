import { useEffect, useRef } from "react";

import type { Copy } from "../lib/i18n";

type Props = {
  t: Copy;
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
};

export function Composer({ t, value, busy, onChange, onSend, onStop }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!busy) ref.current?.focus();
  }, [busy]);

  return (
    <form
      className="border-t border-line px-4 py-3 sm:px-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSend();
      }}
    >
      <div className="flex items-end gap-2 rounded-2xl border border-line bg-white px-3 py-2 shadow-sm focus-within:border-indigo">
        <label className="sr-only" htmlFor="question">
          {t.placeholder}
        </label>
        <textarea
          id="question"
          ref={ref}
          data-testid="composer"
          rows={2}
          maxLength={8000}
          value={value}
          disabled={busy}
          placeholder={t.placeholder}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (!busy) onSend();
            }
          }}
          className="max-h-40 min-h-[3rem] flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-6 outline-none placeholder:text-muted/80 disabled:opacity-60"
        />
        {busy ? (
          <button
            type="button"
            data-testid="stop"
            onClick={onStop}
            className="mb-1 rounded-xl border border-copper px-4 py-2 text-sm font-medium text-copper"
          >
            {t.stop}
          </button>
        ) : (
          <button
            type="submit"
            data-testid="send"
            disabled={!value.trim()}
            className="mb-1 rounded-xl bg-indigo px-4 py-2 text-sm font-medium text-cream disabled:cursor-not-allowed disabled:bg-indigo/35"
          >
            {t.send}
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{t.hint}</p>
    </form>
  );
}
