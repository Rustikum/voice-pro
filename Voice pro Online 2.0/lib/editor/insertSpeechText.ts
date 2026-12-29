import type { Editor } from "@tiptap/react";
import { normalizePlainTextCapitalization } from "@/lib/text/formatting";

export function insertSpeechText(
  editor: Editor,
  value: string,
  addSpacing: boolean
) {
  if (!value) return;

  const { state } = editor;
  const { selection } = state;
  const from = selection.from;
  const to = selection.to;

  let insertion = value;

  if (addSpacing) {
    const beforeText = state.doc.textBetween(0, from, "\n");
    const afterText = state.doc.textBetween(to, state.doc.content.size, "\n");

    const needsSpaceBefore =
      beforeText.length > 0 &&
      !/\s$/.test(beforeText) &&
      !/^\n/.test(value);

    const needsSpaceAfter =
      afterText.length > 0 &&
      !/^[\s.,!?;:…»)\]}]/.test(afterText) &&
      !/\n$/.test(value);

    const trimmedBefore = beforeText.replace(/[\s\u00A0]+$/u, "");
    const atSentenceStart =
      trimmedBefore.length === 0 || /[.!?…]$/.test(trimmedBefore);
    const atLineStart = /\n$/.test(beforeText);

    const adjustedValue = normalizePlainTextCapitalization(
      value,
      atSentenceStart || atLineStart
    );

    insertion =
      (needsSpaceBefore ? " " : "") +
      adjustedValue +
      (needsSpaceAfter ? " " : "");
  }

  editor
    .chain()
    .focus()
    .unsetAllMarks()
    .insertContent(insertion)
    .unsetAllMarks()
    .run();
}