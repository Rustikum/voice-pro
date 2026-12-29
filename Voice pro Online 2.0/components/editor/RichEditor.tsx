"use client";

import { EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";

type Props = {
  editor: Editor | null;
  fontSize: number;
  interim: string;
  className?: string;
};

export function RichEditor({
  editor,
  fontSize,
  interim,
  className = "h-[32dvh] min-h-[180px] max-h-[300px] sm:h-[46vh] sm:min-h-[300px] sm:max-h-[520px]",
}: Props) {
  if (!editor) {
    return (
      <div
        className={`flex items-center justify-center text-sm text-slate-400 ${className}`}
      >
        Загрузка редактора…
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col overflow-hidden bg-white text-slate-900 dark:bg-slate-900/40 dark:text-slate-100 ${className}`}
      style={{ fontSize }}
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        <EditorContent editor={editor} />
      </div>

      {interim && (
        <div className="pointer-events-none absolute bottom-2 left-3 right-3 z-10 rounded-xl bg-indigo-50/95 px-2.5 py-1.5 text-[11.5px] italic text-indigo-700 shadow-sm backdrop-blur sm:left-4 sm:right-4 sm:px-3 sm:py-2 sm:text-[12px] dark:bg-indigo-500/20 dark:text-indigo-200">
          {interim}
        </div>
      )}
    </div>
  );
}