"use client";

import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import { formatHtmlTextPreservingMarkup } from "@/lib/text/formatting";
import { htmlToPlainText } from "@/lib/text/htmlText";
import { trackGoal } from "@/lib/analytics";

type Options = {
  editor: Editor | null;
};

export function useEditorFormatting({ editor }: Options) {
  const [formatBackup, setFormatBackup] = useState<string | null>(null);
  const [formatMessage, setFormatMessage] = useState("");
  const [canUndo, setCanUndo] = useState(false);

  useEffect(() => {
    if (!editor) return;

    const update = () => {
      setCanUndo(editor.can().undo());
    };

    update();
    editor.on("transaction", update);
    editor.on("selectionUpdate", update);

    return () => {
      editor.off("transaction", update);
      editor.off("selectionUpdate", update);
    };
  }, [editor]);

  const bold = () => {
    if (!editor) return;
    editor.chain().focus().toggleBold().run();
    setFormatBackup(null);
    setFormatMessage("");
  };

  const underline = () => {
    if (!editor) return;
    editor.chain().focus().toggleUnderline().run();
    setFormatBackup(null);
    setFormatMessage("");
  };

  const highlight = (hex: string) => {
    if (!editor) return;

    const currentlyActive = editor.isActive("highlight", { color: hex });

    if (currentlyActive) {
      editor.chain().focus().unsetHighlight().run();
    } else {
      editor.chain().focus().setHighlight({ color: hex }).run();
    }

    setFormatBackup(null);
    setFormatMessage("");
  };

  const formatAll = () => {
    if (!editor) return;
    trackGoal("format_text");

    const html = editor.getHTML();
    if (!htmlToPlainText(html).trim()) return;

    const formatted = formatHtmlTextPreservingMarkup(html);
    if (formatted === html) {
      setFormatMessage("Текст уже выглядит аккуратно.");
      return;
    }

    setFormatBackup(html);
    editor.commands.setContent(formatted, { emitUpdate: true });
    setFormatMessage(
      "Текст отформатирован. Можно отменить кнопкой «Отменить»."
    );
  };

  /**
   * Внешнее изменение содержимого (например, от ИИ).
   * Сохраняет старый HTML, чтобы кнопка «Отменить» вернула текст.
   */
  const applyExternalChange = (newHtml: string, message?: string) => {
    if (!editor) return;
    const oldHtml = editor.getHTML();
    setFormatBackup(oldHtml);
    editor.commands.setContent(newHtml, { emitUpdate: true });
    setFormatMessage(
      message || "Текст изменён. Можно отменить кнопкой «Отменить»."
    );
  };

  const undo = () => {
    if (!editor) return;

    if (formatBackup !== null) {
      editor.commands.setContent(formatBackup, { emitUpdate: true });
      setFormatBackup(null);
      setFormatMessage("Предыдущее изменение отменено.");
      return;
    }

    editor.chain().focus().undo().run();
    setFormatMessage("Последнее действие отменено.");
  };

  const clearFormatState = () => {
    setFormatBackup(null);
    setFormatMessage("");
  };

  return {
    formatBackup,
    formatMessage,
    canUndo: canUndo || formatBackup !== null,
    bold,
    underline,
    highlight,
    formatAll,
    applyExternalChange,
    undo,
    clearFormatState,
  };
}