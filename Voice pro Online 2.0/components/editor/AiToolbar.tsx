"use client";

import { AI_MODES } from "@/lib/ai/types";
import type { AiMode } from "@/lib/ai/types";

type Props = {
  onApply: (mode: AiMode) => void;
  isLoading: AiMode | null;
  disabled: boolean;
  remaining: number | null;
  limit: number;
};

export function AiToolbar({
  onApply,
  isLoading,
  disabled,
  remaining,
  limit,
}: Props) {
  const limitReached = remaining !== null && remaining <= 0;

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-gradient-to-r from-violet-50/70 via-indigo-50/50 to-transparent px-2.5 py-2 sm:gap-2 sm:px-3 dark:border-slate-800 dark:from-violet-950/30 dark:via-indigo-950/20 dark:to-transparent">
      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-violet-600 sm:text-[11px] dark:text-violet-400">
        ✨ ИИ
      </span>

      {AI_MODES.map((item) => {
        const active = isLoading === item.mode;
        return (
          <button
            key={item.mode}
            type="button"
            onClick={() => onApply(item.mode)}
            disabled={disabled || isLoading !== null || limitReached}
            title={
              limitReached
                ? "Дневной лимит исчерпан"
                : item.hint
            }
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-medium transition sm:text-[11.5px] ${
              active
                ? "border-violet-400 bg-violet-100 text-violet-800 dark:border-violet-500/60 dark:bg-violet-500/25 dark:text-violet-200"
                : "border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-violet-500/50 dark:hover:bg-violet-500/20 dark:hover:text-violet-200"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            {active ? (
              <>
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-violet-500" />
                <span>Обработка…</span>
              </>
            ) : (
              item.shortLabel
            )}
          </button>
        );
      })}

      <span
        className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:text-[10.5px] ${
          limitReached
            ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
        }`}
        title="Дневной лимит бесплатных ИИ-запросов"
      >
        {remaining === null
          ? `Лимит: ${limit}/день`
          : limitReached
          ? "Лимит исчерпан"
          : `Осталось: ${remaining}/${limit}`}
      </span>
    </div>
  );
}