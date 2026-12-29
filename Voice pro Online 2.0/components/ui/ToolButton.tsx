import type { ReactNode } from "react";

type Props = {
  label: string;
  hint?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
};

export function ToolButton({
  label,
  hint,
  active = false,
  disabled = false,
  onClick,
  children,
}: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={hint ?? label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-6 min-w-6 shrink-0 items-center justify-center gap-1 rounded-md px-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:h-7 sm:min-w-7 sm:rounded-lg sm:px-1.5 sm:text-[11.5px] ${
        active
          ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      }`}
    >
      {children}
    </button>
  );
}