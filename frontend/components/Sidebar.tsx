import type { Conversation } from "../lib/types";
import type { Copy } from "../lib/i18n";

type Props = {
  t: Copy;
  conversations: Conversation[];
  activeId: string | null;
  onNew: () => void;
  onClear: () => void;
  onSelect: (id: string) => void;
};

export function Sidebar({ t, conversations, activeId, onNew, onClear, onSelect }: Props) {
  return (
    <aside className="hidden min-h-0 flex-col border-r border-line bg-side md:flex">
      <div className="px-4 pb-4 pt-5">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-indigo font-serif text-lg text-cream">
            F
          </span>
          <div>
            <p className="font-serif text-[1.45rem] leading-none tracking-tight">Fonte</p>
            <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-muted">{t.mark}</p>
          </div>
        </div>
        <button
          type="button"
          data-testid="new-chat"
          onClick={onNew}
          className="mt-5 w-full rounded-xl border border-indigo/20 bg-card px-3 py-2 text-left text-sm font-medium text-indigo transition hover:border-indigo"
        >
          + {t.newChat}
        </button>
      </div>
      <div className="px-4 pb-2 text-[11px] uppercase tracking-[0.16em] text-muted">{t.history}</div>
      <div className="scroll min-h-0 flex-1 overflow-y-auto px-2">
        {conversations.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted">{t.emptyHistory}</p>
        ) : (
          <ul className="space-y-1 pb-3">
            {conversations.map((conversation) => {
              const active = conversation.id === activeId;
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    data-testid="history-item"
                    onClick={() => onSelect(conversation.id)}
                    className={`w-full truncate rounded-lg px-3 py-2 text-left text-sm ${
                      active
                        ? "border-l-2 border-copper bg-card font-medium text-ink"
                        : "text-ink/80 hover:bg-card/70"
                    }`}
                    title={conversation.title}
                  >
                    {conversation.title}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="border-t border-line px-4 py-4">
        {conversations.length > 0 ? (
          <button
            type="button"
            onClick={onClear}
            className="mb-3 text-xs text-muted underline-offset-2 hover:underline"
          >
            {t.clear}
          </button>
        ) : null}
        <p className="text-sm font-medium leading-snug">André Paulo Dantas de Araújo</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{t.degree}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{t.areas}</p>
      </div>
    </aside>
  );
}
