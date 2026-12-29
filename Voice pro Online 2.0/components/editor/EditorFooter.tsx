"use client";

type Props = {
  text: string;
  error: string;
  formatMessage: string;
};

export function EditorFooter({ text, error, formatMessage }: Props) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
      <span>Слов: {words}</span>
      <span>·</span>
      <span>Символов: {chars}</span>

      {formatMessage && (
        <span className="ml-2 text-indigo-600 dark:text-indigo-400">
          {formatMessage}
        </span>
      )}

      {error && (
        <span className="ml-auto text-rose-600 dark:text-rose-400">
          {error}
        </span>
      )}
    </div>
  );
}