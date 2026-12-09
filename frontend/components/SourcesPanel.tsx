import type { Copy } from "../lib/i18n";
import type { Source } from "../lib/types";

type Props = {
  t: Copy;
  sources: Source[];
  open: boolean;
  onClose: () => void;
};

export function SourcesPanel({ t, sources, open, onClose }: Props) {
  const max = sources.reduce((best, source) => Math.max(best, source.score), 0);

  return (
    <aside
      data-testid="sources"
      className={`${
        open ? "fixed inset-y-3 right-3 z-20 flex w-[min(100%-1.5rem,22rem)] rounded-2xl border shadow-desk" : "hidden"
      } min-h-0 flex-col border-line bg-card xl:static xl:z-auto xl:flex xl:w-auto xl:rounded-none xl:border-y-0 xl:border-r-0 xl:shadow-none`}
    >
      <div className="flex items-center justify-between border-b border-line px-4 py-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted">{t.sources}</p>
          <p className="mt-1 text-sm text-ink">
            {sources.length === 0 ? "—" : sources.length}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2 py-1 text-sm text-muted xl:hidden"
        >
          {t.closeSources}
        </button>
      </div>
      <div className="scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {sources.length === 0 ? (
          <p className="px-1 py-2 text-sm leading-6 text-muted">{t.noSources}</p>
        ) : (
          <ul className="space-y-3">
            {sources.map((source) => {
              const width = max > 0 ? Math.max(8, Math.round((source.score / max) * 100)) : 8;
              return (
                <li
                  key={source.id}
                  data-testid="source-card"
                  className="rounded-xl border border-line bg-white px-3 py-3"
                >
                  <p className="text-sm font-medium leading-snug">{source.title}</p>
                  <p className="mt-1 truncate font-mono text-[11px] text-muted">{source.source}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#efe6da]">
                      <div className="h-full rounded-full bg-copper" style={{ width: `${width}%` }} />
                    </div>
                    <span className="font-mono text-[11px] text-muted">{source.score.toFixed(2)}</span>
                  </div>
                  <p className="mt-2 text-[13px] leading-5 text-ink/80">{source.excerpt}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
