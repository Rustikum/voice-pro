"use client";

import type { RecordingMode } from "@/lib/speech/types";

type Props = {
  mode: RecordingMode;
  lang: "ru-RU" | "en-US";
  onLangChange: (lang: "ru-RU" | "en-US") => void;
  onStart: () => void;
  onPause: () => void;
  onFinish: () => void;
};

export function RecordingControls({
  mode,
  lang,
  onLangChange,
  onStart,
  onPause,
  onFinish,
}: Props) {
  const isListening = mode === "listening";
  const isPaused = mode === "paused";
  const isIdle = mode === "idle";

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
      {isIdle && (
        <button
          type="button"
          onClick={onStart}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          🎤 Начать диктовку
        </button>
      )}

      {isListening && (
        <>
          <button
            type="button"
            onClick={onPause}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-amber-600"
          >
            ⏸ Пауза
          </button>
          <button
            type="button"
            onClick={onFinish}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
          >
            ⏹ Завершить
          </button>
          <span className="ml-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Микрофон работает
          </span>
        </>
      )}

      {isPaused && (
        <>
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            ▶ Продолжить
          </button>
          <button
            type="button"
            onClick={onFinish}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
          >
            ⏹ Завершить
          </button>
        </>
      )}

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => onLangChange("ru-RU")}
          className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
            lang === "ru-RU"
              ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30"
              : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          }`}
        >
          RU
        </button>
        <button
          type="button"
          onClick={() => onLangChange("en-US")}
          className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
            lang === "en-US"
              ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30"
              : "text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          }`}
        >
          EN
        </button>
      </div>
    </div>
  );
}