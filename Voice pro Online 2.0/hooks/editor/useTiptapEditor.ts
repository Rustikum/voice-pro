"use client";

import { useEffect, useRef } from "react";
import { useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { editorExtensions } from "@/lib/editor/extensions";

type Options = {
  documentId: string;
  content: string;
  onChange: (html: string) => void;
  onBlur?: (html: string) => void;
};

export function useTiptapEditor({
  documentId,
  content,
  onChange,
  onBlur,
}: Options) {
  const onChangeRef = useRef(onChange);
  const onBlurRef = useRef(onBlur);
  const lastLoadedIdRef = useRef<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onBlurRef.current = onBlur;
  }, [onBlur]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: editorExtensions,
    content: "",
    editorProps: {
      attributes: {
        class:
          "voice-editor prose prose-slate max-w-none focus:outline-none min-h-[240px] px-4 py-3 sm:px-6 sm:py-4",
        spellcheck: "true",
      },
    },
    onUpdate: ({ editor }) => {
      onChangeRef.current(editor.getHTML());
    },
    onBlur: ({ editor }) => {
      onBlurRef.current?.(editor.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (!documentId) return;
    if (lastLoadedIdRef.current === documentId) return;

    lastLoadedIdRef.current = documentId;
    editor.commands.setContent(content || "", { emitUpdate: false });
  }, [documentId, content, editor]);

  return editor;
}

export type { Editor };