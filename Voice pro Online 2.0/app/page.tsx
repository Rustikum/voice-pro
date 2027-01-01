"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import Link from "next/link";

import { useDocuments } from "@/hooks/useDocuments";
import { useTheme } from "@/hooks/useTheme";
import { useTiptapEditor } from "@/hooks/editor/useTiptapEditor";
import { useEditorFormatting } from "@/hooks/editor/useEditorFormatting";
import { useSpeechRecognition } from "@/hooks/speech/useSpeechRecognition";
import { useAiLimit } from "@/hooks/useAILimit";
import { useDynamicFavicon } from "@/hooks/useDynamicFavicon";

import { DocumentsSidebar } from "@/components/documents/DocumentsSidebar";
import { EditorToolbar } from "@/components/editor/EditorToolbar";
import { AiToolbar } from "@/components/editor/AiToolbar";
import { RichEditor } from "@/components/editor/RichEditor";
import { HelpModal } from "@/components/modals/HelpModal";
import FeedbackModal from "@/components/FeedbackModal";
import { Logo } from "@/components/ui/Logo";

import { insertSpeechText } from "@/lib/editor/insertSpeechText";
import { SPEECH_COMMAND_HINTS } from "@/lib/editor/constants";
import { exportTxt } from "@/lib/documents/exportTxt";
import { createDocxBlob } from "@/lib/documents/exportDocx";
import { exportPdf } from "@/lib/documents/exportPdf";
import { triggerDownload } from "@/lib/documents/download";
import { formatDate, safeFileName } from "@/lib/documents/model";
import { htmlToPlainText, plainTextToHtml } from "@/lib/text/htmlText";
import { trackGoal } from "@/lib/analytics";
import { improveText, AiRequestError } from "@/lib/ai/client";
import type { AiMode } from "@/lib/ai/types";

const FAQ_ITEMS = [
  {
    q: "Нужна ли регистрация?",
    a: "Нет. Сервис бесплатный и работает без регистрации. Все документы хранятся только в вашем браузере.",
  },
  {
    q: "Что умеет ИИ-помощник?",
    a: "Переписывает текст в деловом или разговорном стиле без изменения смысла, проверяет орфографию и пунктуацию, переводит на английский. Бесплатно доступно до 10 запросов в день.",
  },
  {
    q: "Куда попадают мои тексты?",
    a: "Тексты хранятся в localStorage вашего браузера. При использовании ИИ-функций текст отправляется провайдеру модели для обработки и не сохраняется на наших серверах.",
  },
  {
    q: "В каких браузерах работает диктовка?",
    a: "Лучше всего в Chrome и Edge на компьютере и Android. В Safari на iOS распознавание работает нестабильно.",
  },
   {
    q: "Можно ли отменить действие ИИ?",
    a: "Да. После обработки текста ИИ нажмите «Отменить» — вернётся исходный текст.",
  },
  {
    q: "Сохраняется ли форматирование при экспорте?",
    a: "В TXT — только чистый текст. В Word и PDF сохраняются жирный, подчёркивание и цветной маркер.",
  },
];

const GHOST_BUTTON =
  "inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-[11.5px] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-100";

export default function Home() {
  const {
    documents,
    activeDocument,
    activeDocumentId,
    loaded,
    error: docsError,
    setError: setDocsError,
    documentsRef,
    activeDocumentIdRef,
    updateDocuments,
    addDocument,
    selectDocument,
    renameDocument,
    deleteDocument,
  } = useDocuments();

  const {
    isDarkTheme,
    setIsDarkTheme,
    editorFontSize,
    setEditorFontSize,
  } = useTheme();

  const { remaining, limit, setRemaining, setLimit } = useAiLimit();

  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showCommandHints, setShowCommandHints] = useState(false);
  const [isToolbarOpen, setIsToolbarOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [recognitionLang, setRecognitionLang] = useState<"ru-RU" | "en-US">(
    "ru-RU"
  );
  const [aiLoading, setAiLoading] = useState<AiMode | null>(null);
  const [aiError, setAiError] = useState("");

  const copyTimerRef = useRef<number | null>(null);
  const saveFlashTimerRef = useRef<number | null>(null);
  const formattingRef = useRef<ReturnType<typeof useEditorFormatting> | null>(
    null
  );

  const handleEditorChange = (html: string) => {
    const plain = htmlToPlainText(html);
    const id = activeDocumentIdRef.current;

    updateDocuments(
      documentsRef.current.map((document) =>
        document.id === id
          ? { ...document, content: html, text: plain, updatedAt: Date.now() }
          : document
      )
    );

    setIsSaving(true);
    if (saveFlashTimerRef.current !== null) {
      window.clearTimeout(saveFlashTimerRef.current);
    }
    saveFlashTimerRef.current = window.setTimeout(() => {
      setIsSaving(false);
    }, 600);
  };

  const editor = useTiptapEditor({
    documentId: activeDocumentId,
    content: activeDocument?.content ?? "",
    onChange: handleEditorChange,
  });

  const editorRef = useRef<Editor | null>(null);
  editorRef.current = editor;

  const formatting = useEditorFormatting({ editor });
  formattingRef.current = formatting;

  const speech = useSpeechRecognition({
    lang: recognitionLang,
    activeDocumentIdRef,
    onFinal: (text, recordingDocumentId) => {
      if (activeDocumentIdRef.current !== recordingDocumentId) return;

      const currentEditor = editorRef.current;
      if (!currentEditor) return;

      insertSpeechText(currentEditor, text, true);
      formattingRef.current?.clearFormatState();
    },
  });

  const isListening = speech.mode === "listening";
  useDynamicFavicon(isListening);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (saveFlashTimerRef.current !== null) {
        window.clearTimeout(saveFlashTimerRef.current);
      }
    };
  }, []);

  const plainText = activeDocument?.text ?? "";
  const combinedError = speech.error || docsError || aiError;

  const handleToggleRecording = () => {
    if (isListening) {
      speech.finish();
      return;
    }
    if (!activeDocument) return;
    trackGoal("start_dictation");
    speech.start();
  };

  const handleAddDocument = () => {
    speech.finish();
    trackGoal("create_document");
    addDocument();
    formatting.clearFormatState();
    setCopied(false);
    setAiError("");
  };

  const handleSelectDocument = (id: string) => {
    if (id === activeDocumentIdRef.current) return;
    speech.finish();
    selectDocument(id);
    formatting.clearFormatState();
    setCopied(false);
    setAiError("");
  };

  const handleDeleteDocument = (id: string) => {
    if (id === activeDocumentIdRef.current) {
      speech.finish();
    }
    deleteDocument(id);
    formatting.clearFormatState();
  };

  const handleCopy = async () => {
    if (!plainText.trim()) return;
    trackGoal("copy_text");

    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);

      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }

      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setDocsError("Не удалось скопировать текст.");
    }
  };

  const handleClearText = () => {
    const currentEditor = editorRef.current;
    if (!currentEditor) return;
    if (!htmlToPlainText(currentEditor.getHTML()).trim()) return;

    const confirmed = window.confirm("Очистить текст этого документа?");
    if (!confirmed) return;

    speech.finish();
    currentEditor.commands.setContent("", { emitUpdate: true });
    formatting.clearFormatState();
    setDocsError("");
    setAiError("");
    setCopied(false);
  };

  const handleDownloadTxt = () => {
    if (!activeDocument || !plainText.trim()) return;
    trackGoal("download_txt");
    exportTxt(plainText, activeDocument.title);
  };

  const handleDownloadWord = async () => {
    if (!activeDocument) return;

    const currentEditor = editorRef.current;
    const html = currentEditor
      ? currentEditor.getHTML()
      : activeDocument.content;

    if (!htmlToPlainText(html).trim()) return;

    trackGoal("download_word");

    try {
      setDocsError("");
      const blob = await createDocxBlob(html);
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${safeFileName(activeDocument.title)}.docx`);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Word export error:", error);
      setDocsError("Не удалось создать файл Word.");
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeDocument) return;

    const currentEditor = editorRef.current;
    const html = currentEditor
      ? currentEditor.getHTML()
      : activeDocument.content;

    if (!htmlToPlainText(html).trim()) return;

    trackGoal("download_pdf");

    try {
      setDocsError("");
      await exportPdf(html, activeDocument.title);
    } catch (error) {
      console.error("PDF export error:", error);
      setDocsError("Не удалось создать файл PDF.");
    }
  };

  const handleInsertSymbol = (value: string) => {
    const currentEditor = editorRef.current;
    if (!currentEditor) return;

    currentEditor.chain().focus().insertContent(value).run();
    formatting.clearFormatState();
  };

  const handleAiApply = async (mode: AiMode) => {
    const currentEditor = editorRef.current;
    if (!currentEditor) return;

    const text = currentEditor.getText();
    if (!text.trim()) {
      setAiError("Сначала введите или надиктуйте текст.");
      return;
    }

    setAiLoading(mode);
    setAiError("");

    try {
      const res = await improveText(text, mode);

      if (res.result && res.result.trim()) {
        const html = plainTextToHtml(res.result);
        formattingRef.current?.applyExternalChange(
          html,
          "Текст обработан ИИ. Можно отменить кнопкой «Отменить»."
        );
        trackGoal("ai_improve");
        setRemaining(res.remaining);
        setLimit(res.limit);
      } else {
        setAiError("ИИ не вернул результат. Попробуйте ещё раз.");
      }
    } catch (err: unknown) {
      const e = err as AiRequestError;
      setAiError(e?.message || "Не удалось обработать текст.");
      if (typeof e?.remaining === "number") setRemaining(e.remaining);
      if (typeof e?.limit === "number") setLimit(e.limit);
    } finally {
      setAiLoading(null);
    }
  };

  const wordsCount = plainText.trim()
    ? plainText.trim().split(/\s+/).length
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Шапка */}
      <header className="sticky top-0 z-50 h-12 border-b border-slate-200/80 bg-white/90 backdrop-blur sm:h-14 dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex h-full max-w-6xl items-center gap-1 px-2.5 sm:gap-2 sm:px-4">
          <div className="mr-auto flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/30 sm:h-8 sm:w-8 sm:rounded-xl">
              <Logo className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[12.5px] font-bold leading-tight sm:text-[14px]">
                Voice Pro Online
              </h1>
              <p className="hidden text-[10px] leading-tight text-slate-500 sm:block dark:text-slate-400">
                Голосовой ввод и ИИ-редактор
              </p>
            </div>
          </div>

          <span
            title={isSaving ? "Сохранение…" : "Автосохранение включено"}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 sm:px-2 sm:py-1 sm:text-[11px] dark:text-emerald-400"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${
                isSaving ? "animate-ping bg-amber-400" : "bg-emerald-500"
              }`}
            />
            <span className="hidden md:inline">
              {isSaving ? "Сохранение…" : "Автосохранение включено"}
            </span>
          </span>

          <button
            type="button"
            onClick={() => setIsFeedbackOpen(true)}
            className={`${GHOST_BUTTON} px-1.5 sm:px-2.5`}
            title="Обратная связь"
            aria-label="Обратная связь"
          >
            ✉
          </button>

          <button
            type="button"
            onClick={() => setIsDarkTheme(!isDarkTheme)}
            className={`${GHOST_BUTTON} px-1.5 sm:px-2.5`}
            title={isDarkTheme ? "Дневная тема" : "Ночная тема"}
            aria-label="Переключить тему"
          >
            {isDarkTheme ? "☀" : "🌙"}
          </button>

          <button
            type="button"
            onClick={() => setIsSidebarOpen((v) => !v)}
            aria-expanded={isSidebarOpen}
            aria-controls="documents-sidebar"
            title={
              isSidebarOpen
                ? "Скрыть мои документы"
                : "Открыть мои документы"
            }
            className={`${GHOST_BUTTON} shrink-0 ${
              isSidebarOpen
                ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/50 dark:bg-indigo-500/20 dark:text-indigo-200"
                : ""
            }`}
          >
            <span>☰</span>
            <span className="hidden sm:inline">Мои документы</span>
            <span className="sm:hidden">Док.</span>
            <span className="rounded-full bg-indigo-500/15 px-1 py-0 text-[9.5px] font-bold text-indigo-600 sm:px-1.5 sm:text-[10px] dark:text-indigo-300">
              {documents.length}
            </span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-2.5 py-2.5 sm:px-4 sm:py-4">
        <p className="mb-2 text-center text-[10.5px] text-slate-500 sm:mb-3 sm:text-[12px] dark:text-slate-400">
          Диктуйте, улучшайте с ИИ и сохраняйте тексты — всё остаётся в браузере.
        </p>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-200/40 sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-black/30">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-2.5 py-2 sm:px-4 sm:py-2.5 dark:border-slate-800">
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[12.5px] font-semibold sm:text-[14px]">
                {activeDocument?.title ?? "Новый документ"}
              </h3>
              <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                Изменено:{" "}
                {activeDocument
                  ? formatDate(activeDocument.updatedAt)
                  : "только что"}
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleRecording}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-md transition sm:rounded-xl sm:px-4 sm:py-2 sm:text-[12.5px] ${
                isListening
                  ? "bg-rose-500 shadow-rose-500/30 hover:bg-rose-600"
                  : "bg-indigo-600 shadow-indigo-500/30 hover:bg-indigo-500"
              }`}
            >
              {isListening ? (
                <>
                  <span className="sm:hidden">⏹ Стоп</span>
                  <span className="hidden sm:inline">
                    ⏹ Остановить диктовку
                  </span>
                </>
              ) : (
                <span>🎙 Диктовать</span>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/60 px-2.5 py-1 text-[10px] text-slate-500 sm:px-4 sm:py-1.5 sm:text-[11px] dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 truncate">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  isListening
                    ? "animate-pulse bg-rose-500"
                    : "bg-slate-400 dark:bg-slate-600"
                }`}
              />
              <span className="truncate">
                {isListening ? "Идёт распознавание…" : "Готов к работе."}
              </span>
            </span>

            <div className="flex shrink-0 items-center gap-2">
              <span className="whitespace-nowrap">
                {wordsCount} сл. · {plainText.length} зн.
              </span>
              <button
                type="button"
                onClick={() => setIsToolbarOpen((v) => !v)}
                className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[9.5px] font-medium text-slate-600 hover:bg-slate-100 sm:rounded-lg sm:px-2 sm:text-[10.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {isToolbarOpen ? "Скрыть ▾" : "Панель ▸"}
              </button>
            </div>
          </div>

          {isToolbarOpen && (
            <>
              <EditorToolbar
                editor={editor}
                lang={recognitionLang}
                onLangChange={setRecognitionLang}
                fontSize={editorFontSize}
                onFontSizeChange={setEditorFontSize}
                onInsertSymbol={handleInsertSymbol}
                onToggleHints={() => setShowCommandHints((v) => !v)}
                showHints={showCommandHints}
                onOpenHelp={() => setIsHelpOpen(true)}
              />
              <AiToolbar
                onApply={handleAiApply}
                isLoading={aiLoading}
                disabled={!plainText.trim() || isListening}
                remaining={remaining}
                limit={limit}
              />
            </>
          )}

          {showCommandHints && (
            <div className="border-b border-slate-200 bg-indigo-50/60 px-2.5 py-1.5 sm:px-4 sm:py-2 dark:border-slate-800 dark:bg-indigo-950/30">
              <div className="flex flex-wrap gap-1">
                {SPEECH_COMMAND_HINTS.map((hint) => (
                  <span
                    key={`${hint.symbol}-${hint.name}`}
                    className="rounded bg-white px-1.5 py-0.5 text-[9.5px] text-slate-600 ring-1 ring-slate-200 sm:rounded-lg sm:px-2 sm:text-[10px] dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
                  >
                    «{hint.commands[0]}» → {hint.symbol}
                  </span>
                ))}
              </div>
            </div>
          )}

          {!loaded ? (
            <div className="flex h-[32dvh] min-h-[180px] max-h-[300px] items-center justify-center text-sm text-slate-400 sm:h-[46vh] sm:min-h-[300px] sm:max-h-[520px]">
              Загрузка документов…
            </div>
          ) : (
            <RichEditor
              editor={editor}
              fontSize={editorFontSize}
              interim={speech.interim}
            />
          )}

                   <div className="grid grid-cols-2 gap-1.5 border-t border-slate-200 bg-slate-50/60 px-2.5 py-1.5 sm:flex sm:items-center sm:gap-2 sm:px-4 sm:py-2.5 dark:border-slate-800 dark:bg-slate-900/40">
            <button
              type="button"
              onClick={formatting.undo}
              disabled={!formatting.canUndo}
              className={GHOST_BUTTON}
              title="Отменить последнее действие (Ctrl+Z)"
            >
              ↺ Отменить
            </button>

            <button
              type="button"
              onClick={handleClearText}
              disabled={!plainText.trim()}
              className={`${GHOST_BUTTON} sm:ml-auto`}
            >
              Очистить
            </button>

            {formatting.formatMessage && (
              <span className="col-span-2 text-[10px] text-indigo-600 sm:col-span-1 sm:ml-1 sm:text-[11px] dark:text-indigo-400">
                {formatting.formatMessage}
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5 border-t border-slate-200 px-2.5 py-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:px-4 sm:py-3 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!plainText.trim()}
              className={GHOST_BUTTON}
            >
              {copied ? "✓ Готово" : "Копировать"}
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              disabled={!plainText.trim()}
              className={GHOST_BUTTON}
            >
              ↓ TXT
            </button>

            <button
              type="button"
              onClick={handleDownloadWord}
              disabled={!plainText.trim()}
              className={GHOST_BUTTON}
            >
              ↓ Word
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!plainText.trim()}
              className={GHOST_BUTTON}
            >
              ↓ PDF
            </button>

            {combinedError && (
              <span className="col-span-4 text-[10.5px] font-medium text-rose-600 sm:col-span-1 sm:ml-auto dark:text-rose-400">
                {combinedError}
              </span>
            )}
          </div>
        </section>

        <section className="mt-3 grid gap-2 sm:mt-4 sm:grid-cols-3 sm:gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:rounded-2xl sm:p-3.5 dark:border-slate-800 dark:bg-slate-900/80">
            <h3 className="text-[11.5px] font-semibold sm:text-[12.5px]">
              Голосовой ввод в браузере
            </h3>
            <p className="mt-1 text-[10.5px] leading-4 text-slate-500 sm:text-[11px] sm:leading-5 dark:text-slate-400">
              Распознавание русской и английской речи работает прямо в
              браузере — устанавливать ничего не нужно.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:rounded-2xl sm:p-3.5 dark:border-slate-800 dark:bg-slate-900/80">
            <h3 className="text-[11.5px] font-semibold sm:text-[12.5px]">
              ИИ-помощник
            </h3>
            <p className="mt-1 text-[10.5px] leading-4 text-slate-500 sm:text-[11px] sm:leading-5 dark:text-slate-400">
              Деловой и разговорный стиль, проверка орфографии и перевод на
              английский — до 10 запросов в день бесплатно.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:rounded-2xl sm:p-3.5 dark:border-slate-800 dark:bg-slate-900/80">
            <h3 className="text-[11.5px] font-semibold sm:text-[12.5px]">
              Экспорт и автосохранение
            </h3>
            <p className="mt-1 text-[10.5px] leading-4 text-slate-500 sm:text-[11px] sm:leading-5 dark:text-slate-400">
              Документы хранятся локально в браузере. Экспорт в TXT, Word и PDF
              с сохранением форматирования.
            </p>
          </div>
        </section>

        <section className="mt-3 rounded-xl border border-slate-200 bg-white p-3 sm:mt-4 sm:rounded-2xl sm:p-4 dark:border-slate-800 dark:bg-slate-900/80">
          <h3 className="mb-2 text-[12.5px] font-semibold sm:mb-2.5 sm:text-[13.5px]">
            Частые вопросы
          </h3>
          <div className="space-y-1.5">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="group rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 sm:rounded-xl sm:px-3.5 sm:py-2.5 dark:border-slate-700/70 dark:bg-slate-800/50"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[11.5px] font-semibold text-slate-800 sm:text-[12px] dark:text-slate-200">
                  <span>{item.q}</span>
                  <span className="shrink-0 text-slate-400 transition group-open:rotate-90">
                    ▸
                  </span>
                </summary>
                <p className="mt-1.5 text-[11px] leading-5 text-slate-600 sm:text-[11.5px] dark:text-slate-400">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-5 pt-1 text-center text-[10.5px] text-slate-400 sm:pb-6 sm:pt-2 sm:text-[11px] dark:text-slate-500">
        <div className="mb-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
          <button
            type="button"
            onClick={() => setIsHelpOpen(true)}
            className="hover:text-slate-600 dark:hover:text-slate-300"
          >
            Как пользоваться
          </button>
          <span>·</span>
          <Link
            href="/privacy"
            className="hover:text-slate-600 dark:hover:text-slate-300"
          >
            Политика конфиденциальности
          </Link>
          <span>·</span>
          <Link
            href="/terms"
            className="hover:text-slate-600 dark:hover:text-slate-300"
          >
            Пользовательское соглашение
          </Link>
          <span>·</span>
          <button
            type="button"
            onClick={() => setIsFeedbackOpen(true)}
            className="hover:text-slate-600 dark:hover:text-slate-300"
          >
            Обратная связь
          </button>
        </div>
        <p>
          Voice Pro Online © {new Date().getFullYear()} · Тексты хранятся
          локально в вашем браузере
        </p>
      </footer>

      <div id="documents-sidebar">
        <DocumentsSidebar
          documents={documents}
          activeId={activeDocumentId}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          onSelect={handleSelectDocument}
          onAdd={handleAddDocument}
          onRename={renameDocument}
          onDelete={handleDeleteDocument}
        />
      </div>

      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />
    </div>
  );
}