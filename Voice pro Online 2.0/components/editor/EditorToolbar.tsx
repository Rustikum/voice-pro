"use client";

import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import { ToolButton } from "@/components/ui/ToolButton";
import { Divider } from "@/components/ui/Divider";
import { HIGHLIGHT_COLORS, SYMBOLS } from "@/lib/editor/constants";

type Props = {
  editor: Editor | null;
  lang: "ru-RU" | "en-US";
  onLangChange: (lang: "ru-RU" | "en-US") => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  onInsertSymbol: (symbol: string) => void;
  onToggleHints: () => void;
  showHints: boolean;
  onOpenHelp: () => void;
};

export function EditorToolbar({
  editor,
  lang,
  onLangChange,
  fontSize,
  onFontSizeChange,
  onInsertSymbol,
  onToggleHints,
  showHints,
  onOpenHelp,
}: Props) {
  const [isBold, setIsBold] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [activeHighlight, setActiveHighlight] = useState<string | null>(null);

  useEffect(() => {
    if (!editor) return;

    const update = () => {
      setIsBold(editor.isActive("bold"));
      setIsUnderline(editor.isActive("underline"));

      let active: string | null = null;
      for (const c of HIGHLIGHT_COLORS) {
        if (editor.isActive("highlight", { color: c.color })) {
          active = c.color;
          break;
        }
      }
      setActiveHighlight(active);
    };

    update();
    editor.on("selectionUpdate", update);
    editor.on("transaction", update);

    return () => {
      editor.off("selectionUpdate", update);
      editor.off("transaction", update);
    };
  }, [editor]);

  if (!editor) return null;

  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-2 py-1.5 [scrollbar-width:none] sm:flex-wrap sm:gap-1.5 sm:px-3 sm:py-2 dark:border-slate-800 dark:bg-slate-900/60 [&::-webkit-scrollbar]:hidden">
      <select
        aria-label="Язык распознавания"
        value={lang}
        onChange={(e) => onLangChange(e.target.value as "ru-RU" | "en-US")}
        className="h-6 shrink-0 rounded-md border border-slate-200 bg-white px-1.5 text-[10.5px] font-semibold text-slate-700 outline-none focus:border-indigo-400 sm:h-7 sm:rounded-lg sm:px-2 sm:text-[11px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
      >
        <option value="ru-RU">RU</option>
        <option value="en-US">EN</option>
      </select>

      <Divider />

      <ToolButton
        label="Жирный"
        hint="Жирный (Ctrl+B)"
        active={isBold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <b>Ж</b>
      </ToolButton>

      <ToolButton
        label="Подчёркнутый"
        hint="Подчёркивание (Ctrl+U)"
        active={isUnderline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <u>Ч</u>
      </ToolButton>

      <div className="inline-flex shrink-0 items-center rounded-md border border-slate-200 bg-white p-0.5 sm:rounded-lg dark:border-slate-700 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => onFontSizeChange(Math.max(12, fontSize - 1))}
          title="Уменьшить шрифт"
          className="rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-100 sm:px-1.5 sm:text-[11px] dark:text-slate-300 dark:hover:bg-slate-700"
        >
          A-
        </button>
        <button
          type="button"
          onClick={() => onFontSizeChange(Math.min(28, fontSize + 1))}
          title="Увеличить шрифт"
          className="rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-100 sm:px-1.5 sm:text-[11px] dark:text-slate-300 dark:hover:bg-slate-700"
        >
          A+
        </button>
      </div>

      <span className="hidden shrink-0 text-[10.5px] text-slate-500 sm:inline dark:text-slate-400">
        Маркер
      </span>

      <div className="flex shrink-0 items-center gap-1">
        {HIGHLIGHT_COLORS.map((c) => {
          const isActive = activeHighlight === c.color;
          return (
            <button
              key={c.key}
              type="button"
              aria-label={`Маркер: ${c.label}`}
              aria-pressed={isActive}
              title={
                isActive ? `Снять маркер (${c.label})` : `Маркер: ${c.label}`
              }
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (isActive) {
                  editor.chain().focus().unsetHighlight().run();
                } else {
                  editor.chain().focus().setHighlight({ color: c.color }).run();
                }
              }}
              className={`h-4.5 w-4.5 rounded border transition-all sm:h-5 sm:w-5 ${
                isActive
                  ? "scale-110 border-white ring-2 ring-indigo-500 dark:border-slate-900"
                  : "border-slate-300 hover:scale-105 dark:border-slate-600"
              }`}
              style={{ backgroundColor: c.color, width: "1.125rem", height: "1.125rem" }}
            />
          );
        })}
      </div>

      <Divider />

      <span className="hidden shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:inline dark:text-slate-500">
        Знаки
      </span>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        {SYMBOLS.map((s) => (
          <ToolButton
            key={s.label}
            label={s.label}
            hint={s.command ? `Голосом: «${s.command}»` : undefined}
            onClick={() => onInsertSymbol(s.value)}
          >
            {s.label}
          </ToolButton>
        ))}

        <ToolButton
          label="Строка"
          hint="Перенос строки"
          onClick={() => editor.chain().focus().setHardBreak().run()}
        >
          ↵
        </ToolButton>

        <ToolButton
          label="Абзац"
          hint="Новый абзац"
          onClick={() => editor.chain().focus().splitBlock().run()}
        >
          ¶
        </ToolButton>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onToggleHints}
          className={`rounded-md px-1.5 py-1 text-[10.5px] font-medium transition sm:rounded-lg sm:px-2 sm:text-[11px] ${
            showHints
              ? "bg-indigo-500/20 text-indigo-600 ring-1 ring-indigo-400/50 dark:text-indigo-300"
              : "text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          ? Команды
        </button>

        <button
          type="button"
          onClick={onOpenHelp}
          className="rounded-md px-1.5 py-1 text-[10.5px] font-medium text-slate-600 transition hover:bg-slate-200/70 sm:rounded-lg sm:px-2 sm:text-[11px] dark:text-slate-300 dark:hover:bg-slate-800"
        >
          ? Инструкция
        </button>
      </div>
    </div>
  );
}