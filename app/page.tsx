
"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Packer, Paragraph, TextRun } from "docx";

type DocumentItem = {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
};

type SpeechResult = {
  isFinal: boolean;
  0: { transcript: string };
};

type SpeechEvent = {
  results: ArrayLike<SpeechResult>;
  resultIndex: number;
};

type SpeechErrorEvent = {
  error: string;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

type RecordingMode = "idle" | "listening" | "paused";

const STORAGE_KEY = "voice-pro:documents";
const ACTIVE_DOCUMENT_KEY = "voice-pro:active-document";
const MAX_RESTART_ATTEMPTS = 5;
const RESTART_DELAY_MS = 300;

const SYMBOLS = [
  { label: ",", value: "," },
  { label: ".", value: "." },
  { label: "?", value: "?" },
  { label: "!", value: "!" },
  { label: ":", value: ":" },
  { label: ";", value: ";" },
  { label: "—", value: " — " },
  { label: "…", value: "…" },
  { label: "«", value: "«" },
  { label: "»", value: "»" },
  { label: "(", value: "(" },
  { label: ")", value: ")" },
];

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createDocument(): DocumentItem {
  return {
    id: createId(),
    title: "Новый документ",
    content: "",
    updatedAt: Date.now(),
  };
}

function safeFileName(value: string) {
  return value.trim().replace(/[\\/:*?"<>|]/g, "_") || "Документ";
}

// Обработка голосовых команд
function formatSpeechCommands(value: string) {
  let result = value;

  const commands: [RegExp, string][] = [
    [/(?<![а-яё])точка с запятой(?![а-яё])/gi, ";"],
    [/(?<![а-яё])вопросительный знак(?![а-яё])/gi, "?"],
    [/(?<![а-яё])восклицательный знак(?![а-яё])/gi, "!"],
    [/(?<![а-яё])открыть кавычки(?![а-яё])/gi, "«"],
    [/(?<![а-яё])закрыть кавычки(?![а-яё])/gi, "»"],
    [/(?<![а-яё])новый абзац(?![а-яё])/gi, "\n\n"],
    [/(?<![а-яё])с новой строки(?![а-яё])/gi, "\n"],
    [/(?<![а-яё])новая строка(?![а-яё])/gi, "\n"],
    [/(?<![а-яё])двоеточие(?![а-яё])/gi, ":"],
    [/(?<![а-яё])запятая(?![а-яё])/gi, ","],
    [/(?<![а-яё])тире(?![а-яё])/gi, "—"],
    [/(?<![а-яё])точка(?![а-яё])/gi, "."],
  ];

  for (const [command, symbol] of commands) {
    result = result.replace(command, symbol);
  }

  result = result.replace(/[ \t]+([,.;:!?])/g, "$1");
  result = result.replace(/([,;:!?])(?=[А-Яа-яЁёA-Za-z])/g, "$1 ");
  result = result.replace(/[ \t]{2,}/g, " ");
  result = result.replace(/^[ \t]+/gm, "");

  result = result.replace(
    /(^|[.!?]\s+|\n+)([а-яё])/g,
    (_, prefix, letter) => prefix + letter.toUpperCase()
  );

  return result.trim();
}

// Форматирование уже готового текста
function formatDocumentText(value: string) {
  let result = value;

  // Перевод строк к единому формату
  result = result.replace(/\r\n/g, "\n");

  // Удаление лишних пробелов
  result = result.replace(/[ \t]+/g, " ");
  result = result.replace(/[ \t]*\n[ \t]*/g, "\n");

  // Убираем пробелы перед знаками препинания
  result = result.replace(/[ \t]+([,.;:!?])/g, "$1");

  // Добавляем пробел после знаков, если его нет
  result = result.replace(/([,;:!?])(?=\S)/g, "$1 ");
  result = result.replace(/([.!?])(?=[А-Яа-яЁёA-Za-z])/g, "$1 ");

  // Убираем лишние пустые строки
  result = result.replace(/\n{3,}/g, "\n\n");

  // Все буквы переводим в нижний регистр
  result = result.toLowerCase();

  // Заглавная буква в начале предложений и абзацев
  result = result.replace(
    /(^|[.!?]\s+|\n+)([а-яёa-z])/g,
    (_, prefix, letter) => prefix + letter.toUpperCase()
  );

  return result.trim();
}

function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export default function Home() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [activeDocumentId, setActiveDocumentId] = useState("");
  const [loaded, setLoaded] = useState(false);

  const [interim, setInterim] = useState("");
  const [mode, setMode] = useState<RecordingMode>("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [formatBackup, setFormatBackup] = useState<string | null>(null);
  const [formatMessage, setFormatMessage] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const documentsRef = useRef<DocumentItem[]>([]);
  const activeDocumentIdRef = useRef("");
  const shouldListenRef = useRef(false);
  const restartAttemptsRef = useRef(0);
  const processedIndexesRef = useRef<Set<number>>(new Set());
  const restartTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeDocument = documents.find(
    (document) => document.id === activeDocumentId
  );

  const text = activeDocument?.content ?? "";

  const updateDocuments = (next: DocumentItem[]) => {
    documentsRef.current = next;
    setDocuments(next);
  };

  const updateActiveContent = (content: string) => {
    const id = activeDocumentIdRef.current;

    updateDocuments(
      documentsRef.current.map((document) =>
        document.id === id
          ? { ...document, content, updatedAt: Date.now() }
          : document
      )
    );

    setCopied(false);
  };

  // Загрузка документов
  useEffect(() => {
    try {
      const savedDocuments = localStorage.getItem(STORAGE_KEY);
      const savedActiveId = localStorage.getItem(ACTIVE_DOCUMENT_KEY);

      let parsedDocuments: DocumentItem[] = [];

      if (savedDocuments) {
        const parsed = JSON.parse(savedDocuments);

        if (Array.isArray(parsed)) {
          parsedDocuments = parsed.filter(
            (item) =>
              item &&
              typeof item.id === "string" &&
              typeof item.title === "string" &&
              typeof item.content === "string"
          );
        }
      }

      if (parsedDocuments.length === 0) {
        parsedDocuments = [createDocument()];
      }

      const selectedDocument = parsedDocuments.find(
        (document) => document.id === savedActiveId
      );

      const selectedId = selectedDocument
        ? selectedDocument.id
        : parsedDocuments[0].id;

      documentsRef.current = parsedDocuments;
      activeDocumentIdRef.current = selectedId;

      setDocuments(parsedDocuments);
      setActiveDocumentId(selectedId);
    } catch {
      const firstDocument = createDocument();

      documentsRef.current = [firstDocument];
      activeDocumentIdRef.current = firstDocument.id;

      setDocuments([firstDocument]);
      setActiveDocumentId(firstDocument.id);
    }

    setLoaded(true);
  }, []);

  // Автоматическое сохранение
  useEffect(() => {
    if (!loaded) return;

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
      localStorage.setItem(ACTIVE_DOCUMENT_KEY, activeDocumentId);
    } catch {
      setError("Не удалось сохранить документы в браузере.");
    }
  }, [documents, activeDocumentId, loaded]);

  // Очистка при закрытии страницы
  useEffect(() => {
    return () => {
      shouldListenRef.current = false;

      recognitionRef.current?.abort();
      recognitionRef.current = null;

      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }

      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Запуск распознавания
  const launchRecognition = () => {
    if (!shouldListenRef.current || recognitionRef.current) return;

    const speechWindow = window as SpeechWindow;

    const SpeechRecognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      shouldListenRef.current = false;
      setMode("idle");
      setError(
        "Ваш браузер не поддерживает голосовой ввод. Попробуйте Google Chrome."
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();

      recognition.lang = "ru-RU";
      recognition.continuous = true;
      recognition.interimResults = true;

      processedIndexesRef.current = new Set();

      const recordingDocumentId = activeDocumentIdRef.current;

      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return;
        if (activeDocumentIdRef.current !== recordingDocumentId) return;

        let interimText = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;

          if (result.isFinal) {
            if (!processedIndexesRef.current.has(i)) {
              processedIndexesRef.current.add(i);
              restartAttemptsRef.current = 0;

              const formatted = formatSpeechCommands(transcript);

              if (formatted) {
                const currentDocument = documentsRef.current.find(
                  (document) => document.id === recordingDocumentId
                );

                const currentText = currentDocument?.content ?? "";

                const separator =
                  currentText && !/[\s\n]$/.test(currentText) ? " " : "";

                updateDocuments(
                  documentsRef.current.map((document) =>
                    document.id === recordingDocumentId
                      ? {
                          ...document,
                          content: currentText + separator + formatted,
                          updatedAt: Date.now(),
                        }
                      : document
                  )
                );
              }
            }
          } else {
            interimText += transcript;
          }
        }

        setInterim(interimText);
      };

      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return;

        if (event.error === "not-allowed") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Разрешите доступ к микрофону в настройках браузера.");
        } else if (event.error === "audio-capture") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Микрофон не найден или занят другой программой.");
        } else if (event.error === "service-not-allowed") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Служба распознавания недоступна.");
        } else if (event.error === "network") {
          setError("Проблема с сетью. Проверьте подключение.");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          setError(`Ошибка распознавания: ${event.error}`);
        }
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;

        recognitionRef.current = null;
        setInterim("");

        if (!shouldListenRef.current) return;

        restartAttemptsRef.current += 1;

        if (restartAttemptsRef.current > MAX_RESTART_ATTEMPTS) {
          shouldListenRef.current = false;
          setMode("idle");
          setError(
            "Распознавание прервалось. Нажмите «Начать диктовку» ещё раз."
          );
          return;
        }

        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          launchRecognition();
        }, RESTART_DELAY_MS);
      };

      recognitionRef.current = recognition;
      recognition.start();

      setMode("listening");
      setError("");
    } catch {
      recognitionRef.current = null;
      shouldListenRef.current = false;
      setMode("idle");
      setError("Не удалось запустить микрофон. Попробуйте ещё раз.");
    }
  };

  const startRecording = () => {
    if (!activeDocument) return;

    setError("");
    setCopied(false);
    setInterim("");

    shouldListenRef.current = true;
    restartAttemptsRef.current = 0;

    launchRecognition();
  };

  const pauseRecording = () => {
    shouldListenRef.current = false;

    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    setMode("paused");
    setInterim("");

    recognitionRef.current?.stop();
  };

  const resumeRecording = () => {
    startRecording();
  };

  const finishRecording = () => {
    shouldListenRef.current = false;

    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    setMode("idle");
    setInterim("");

    recognitionRef.current?.stop();
  };

  // Создание документа
  const addDocument = () => {
    finishRecording();

    const newDocument = createDocument();
    const next = [newDocument, ...documentsRef.current];

    updateDocuments(next);
    activeDocumentIdRef.current = newDocument.id;
    setActiveDocumentId(newDocument.id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Переключение документа
  const selectDocument = (id: string) => {
    if (id === activeDocumentIdRef.current) return;

    finishRecording();

    activeDocumentIdRef.current = id;
    setActiveDocumentId(id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
  };

  const startRename = (document: DocumentItem) => {
    setEditingDocumentId(document.id);
    setRenameValue(document.title);
  };

  const saveRename = (id: string) => {
    const newTitle = renameValue.trim();

    if (!newTitle) {
      setError("Название документа не может быть пустым.");
      return;
    }

    updateDocuments(
      documentsRef.current.map((document) =>
        document.id === id
          ? {
              ...document,
              title: newTitle,
              updatedAt: Date.now(),
            }
          : document
      )
    );

    setEditingDocumentId(null);
    setRenameValue("");
    setError("");
  };

  const cancelRename = () => {
    setEditingDocumentId(null);
    setRenameValue("");
  };

  // Удаление документа
  const deleteDocument = (document: DocumentItem) => {
    const confirmed = window.confirm(
      `Удалить документ «${document.title}»? Это действие нельзя отменить.`
    );

    if (!confirmed) return;

    if (document.id === activeDocumentIdRef.current) {
      finishRecording();
    }

    const remaining = documentsRef.current.filter(
      (item) => item.id !== document.id
    );

    if (remaining.length === 0) {
      remaining.push(createDocument());
    }

    const nextActive =
      remaining.find(
        (item) => item.id === activeDocumentIdRef.current
      ) ?? remaining[0];

    updateDocuments(remaining);
    activeDocumentIdRef.current = nextActive.id;
    setActiveDocumentId(nextActive.id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Ручное редактирование
  const handleTextChange = (value: string) => {
    updateActiveContent(value);
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Вставка символа в место курсора
  const insertAtCursor = (value: string) => {
    const textarea = textareaRef.current;

    if (!textarea) {
      updateActiveContent(text + value);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const newText =
      text.slice(0, start) + value + text.slice(end);

    updateActiveContent(newText);
    setFormatBackup(null);
    setFormatMessage("");

    const newCursorPosition = start + value.length;

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(
        newCursorPosition,
        newCursorPosition
      );
    });
  };

  // Форматирование текста
  const formatCurrentText = () => {
    if (!text.trim()) return;

    const formatted = formatDocumentText(text);

    if (formatted === text) {
      setFormatMessage("Текст уже выглядит аккуратно.");
      return;
    }

    setFormatBackup(text);
    updateActiveContent(formatted);
    setFormatMessage("Текст отформатирован.");
  };

  // Отмена форматирования
  const undoFormatting = () => {
    if (formatBackup === null) return;

    updateActiveContent(formatBackup);
    setFormatBackup(null);
    setFormatMessage("Предыдущее форматирование отменено.");
  };

  // Копирование
  const copyText = async () => {
    if (!text.trim()) return;

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);

      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }

      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setError("Не удалось скопировать текст.");
    }
  };

  // Очистка текста
  const clearText = () => {
    if (!text) return;

    const confirmed = window.confirm("Очистить текст этого документа?");

    if (!confirmed) return;

    updateActiveContent("");
    setInterim("");
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Скачивание TXT
  const downloadText = () => {
    if (!activeDocument || !text.trim()) return;

    const blob = new Blob([text], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${safeFileName(activeDocument.title)}.txt`;
    link.click();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Экспорт Word
  const downloadWord = async () => {
    if (!activeDocument || !text.trim()) return;

    try {
      const paragraphs = text.split(/\r?\n/).map(
        (line) =>
          new Paragraph({
            children: [new TextRun(line || " ")],
          })
      );

      const wordDocument = new Document({
        sections: [
          {
            properties: {},
            children: paragraphs,
          },
        ],
      });

      const blob = await Packer.toBlob(wordDocument);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `${safeFileName(activeDocument.title)}.docx`;
      link.click();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Не удалось создать файл Word.");
    }
  };

  // Экспорт PDF — прямое создание и скачивание файла
  const downloadPdf = async () => {
    if (!activeDocument || !text.trim()) return;

    let container: HTMLDivElement | null = null;

    try {
      setError("");

      // Подключаем библиотеку только при создании PDF
      const html2pdf = (await import("html2pdf.js")).default;

      // Создаём временный контейнер с содержимым документа
      container = document.createElement("div");

      container.style.width = "794px";
      container.style.padding = "60px";
      container.style.backgroundColor = "#ffffff";
      container.style.color = "#222222";
      container.style.fontFamily = "Arial, sans-serif";
      container.style.fontSize = "16px";
      container.style.lineHeight = "1.6";
      container.style.boxSizing = "border-box";
      container.style.position = "fixed";
      container.style.left = "-10000px";
      container.style.top = "0";

      const paragraphs = text
        .split(/\r?\n/)
        .map(
          (line) =>
            `<p style="margin: 0 0 12px; white-space: pre-wrap; overflow-wrap: break-word;">${
              line ? escapeHtml(line) : "&nbsp;"
            }</p>`
        )
        .join("");

      container.innerHTML = `
        <h1 style="
          font-size: 26px;
          margin: 0 0 30px;
          font-weight: 700;
          color: #111827;
        ">
          ${escapeHtml(activeDocument.title)}
        </h1>
        <div>${paragraphs}</div>
      `;

      document.body.appendChild(container);

      await html2pdf()
        .set({
          margin: [15, 15, 15, 15],
          filename: `${safeFileName(activeDocument.title)}.pdf`,
          image: {
            type: "jpeg",
            quality: 0.98,
          },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            logging: false,
          },
          jsPDF: {
            unit: "mm",
            format: "a4",
            orientation: "portrait",
          },
          pagebreak: {
            mode: ["css", "legacy"],
          },
        })
        .from(container)
        .save();

    } catch (error) {
      console.error("PDF export error:", error);
      setError("Не удалось создать PDF. Попробуйте ещё раз.");
    } finally {
      if (container && container.parentNode) {
        container.parentNode.removeChild(container);
      }
    }
  };

  const wordCount = text.trim()
    ? text.trim().split(/\s+/).length
    : 0;

  if (!loaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f7fb] text-slate-500">
        Загружаем документы...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900">
      {/* Шапка */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-6 w-6"
              >
                <rect x="9" y="2" width="6" height="13" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
              </svg>
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-tight">
                Voice <span className="text-blue-600">Pro</span>
              </h1>
              <p className="text-[11px] text-slate-500">
                Голосовой ввод и редактор
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full bg-green-50 px-3 py-2 text-xs font-medium text-green-700 sm:flex">
            <span className="h-2 w-2 rounded-full bg-green-500" />
            Автосохранение включено
          </div>
        </div>
      </header>

      {/* Рабочая область */}
      <section className="mx-auto max-w-7xl px-3 py-4 sm:px-5 sm:py-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              Рабочее пространство
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Диктуйте, редактируйте и сохраняйте документы.
            </p>
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
          {/* Список документов */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Мои документы</h3>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-500">
                {documents.length}
              </span>
            </div>

            <button
              onClick={addDocument}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <span className="text-lg">+</span>
              Создать документ
            </button>

            <div className="max-h-[360px] space-y-2 overflow-y-auto">
              {documents
                .slice()
                .sort((a, b) => b.updatedAt - a.updatedAt)
                .map((document) => {
                  const isActive = document.id === activeDocumentId;
                  const isEditing = editingDocumentId === document.id;

                  return (
                    <div
                      key={document.id}
                      className={`rounded-xl border p-2.5 transition ${
                        isActive
                          ? "border-blue-200 bg-blue-50"
                          : "border-transparent bg-slate-50 hover:border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() => selectDocument(document.id)}
                          className="flex min-w-0 flex-1 items-start gap-2 text-left"
                        >
                          <span
                            className={`mt-0.5 text-base ${
                              isActive ? "text-blue-600" : "text-slate-400"
                            }`}
                          >
                            ▤
                          </span>

                          <span className="min-w-0 flex-1">
                            <span
                              className={`block truncate text-xs font-semibold ${
                                isActive ? "text-blue-700" : "text-slate-700"
                              }`}
                            >
                              {document.title}
                            </span>

                            <span className="mt-1 block text-[10px] text-slate-400">
                              {formatDate(document.updatedAt)}
                            </span>

                            <span className="mt-1 block truncate text-[11px] text-slate-400">
                              {document.content
                                ? document.content.slice(0, 45)
                                : "Пустой документ"}
                            </span>
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            title="Переименовать"
                            aria-label={`Переименовать ${document.title}`}
                            onClick={() => startRename(document)}
                            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white hover:text-blue-600"
                          >
                            ✎
                          </button>

                          <button
                            type="button"
                            title="Удалить"
                            aria-label={`Удалить ${document.title}`}
                            onClick={() => deleteDocument(document)}
                            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white hover:text-red-500"
                          >
                            ×
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-2 space-y-2">
                          <input
                            autoFocus
                            value={renameValue}
                            onChange={(event) =>
                              setRenameValue(event.target.value)
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                saveRename(document.id);
                              }

                              if (event.key === "Escape") {
                                cancelRename();
                              }
                            }}
                            placeholder="Название документа"
                            className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
                          />

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => saveRename(document.id)}
                              className="flex-1 rounded-lg bg-blue-600 px-2 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                            >
                              Сохранить
                            </button>

                            <button
                              type="button"
                              onClick={cancelRename}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-600 hover:bg-slate-50"
                            >
                              Отмена
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            <div className="mt-3 border-t border-slate-100 pt-3 text-[10px] leading-4 text-slate-400">
              Документы хранятся в браузере на этом устройстве.
            </div>
          </aside>

          {/* Редактор */}
          <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Заголовок редактора и запись */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold">
                  {activeDocument?.title}
                </h3>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {activeDocument
                    ? `Изменено: ${formatDate(activeDocument.updatedAt)}`
                    : "Выберите документ"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {mode === "idle" && (
                  <button
                    onClick={startRecording}
                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    <span>🎙</span>
                    Начать диктовку
                  </button>
                )}

                {mode === "listening" && (
                  <button
                    onClick={pauseRecording}
                    className="flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-600"
                  >
                    <span>Ⅱ</span>
                    Пауза
                  </button>
                )}

                {mode === "paused" && (
                  <button
                    onClick={resumeRecording}
                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                  >
                    <span>▶</span>
                    Продолжить
                  </button>
                )}

                {mode !== "idle" && (
                  <button
                    onClick={finishRecording}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:text-red-600"
                  >
                    Завершить
                  </button>
                )}
              </div>
            </div>

            {/* Статус записи */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-2 text-[11px] sm:px-5">
              <span
                className={
                  mode === "listening"
                    ? "font-medium text-green-700"
                    : mode === "paused"
                    ? "font-medium text-amber-700"
                    : "text-slate-400"
                }
              >
                {mode === "listening"
                  ? "● Идёт запись. Говорите в микрофон..."
                  : mode === "paused"
                  ? "Ⅱ Запись приостановлена. Текст сохранён."
                  : "Готов к работе. Можно печатать или диктовать."}
              </span>

              <span className="text-slate-400">
                {wordCount} слов · {text.length} символов
              </span>
            </div>

            {/* Панель быстрых символов */}
            <div className="border-b border-slate-100 px-4 py-2.5 sm:px-5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Знаки
                </span>

                {SYMBOLS.map((symbol) => (
                  <button
                    key={symbol.label}
                    type="button"
                    title={`Вставить ${symbol.label}`}
                    onClick={() => insertAtCursor(symbol.value)}
                    className="min-w-8 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {symbol.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => insertAtCursor("\n")}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 transition hover:border-blue-300 hover:bg-blue-50"
                >
                  ↵ Строка
                </button>

                <button
                  type="button"
                  onClick={() => insertAtCursor("\n\n")}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 transition hover:border-blue-300 hover:bg-blue-50"
                >
                  Абзац
                </button>
              </div>
            </div>

            {/* Текстовое поле */}
            <div className="px-4 pt-3 sm:px-5">
              <textarea
                ref={textareaRef}
                value={text}
                onChange={(event) => handleTextChange(event.target.value)}
                placeholder="Начните печатать или нажмите «Начать диктовку»..."
                className="h-[34vh] min-h-[190px] max-h-[420px] w-full resize-y border-0 bg-transparent text-sm leading-7 text-slate-800 outline-none placeholder:text-slate-300 focus:ring-0 sm:h-[38vh] sm:min-h-[230px] sm:text-base"
              />

              {interim && (
                <p className="mb-3 text-sm text-blue-500" aria-live="polite">
                  {interim}
                </p>
              )}
            </div>

            {/* Форматирование */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={formatCurrentText}
                disabled={!text.trim()}
                className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ✨ Форматировать
              </button>

              <button
                type="button"
                onClick={undoFormatting}
                disabled={formatBackup === null}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-blue-300 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↶ Отменить форматирование
              </button>

              {formatMessage && (
                <span className="text-[11px] text-green-600">
                  {formatMessage}
                </span>
              )}
            </div>

            {/* Ошибки */}
            {error && (
              <div
                className="mx-4 mb-3 rounded-xl bg-red-50 px-3 py-2.5 text-xs text-red-600 sm:mx-5"
                role="alert"
              >
                {error}
              </div>
            )}

            {/* Экспорт и действия */}
            <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={copyText}
                  disabled={!text.trim()}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copied ? "✓ Скопировано" : "Копировать"}
                </button>

                <button
                  onClick={downloadText}
                  disabled={!text.trim()}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓ TXT
                </button>

                <button
                  onClick={downloadWord}
                  disabled={!text.trim()}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓ Word
                </button>

                <button
                  onClick={downloadPdf}
                  disabled={!text.trim()}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↓ PDF
                </button>

                <button
                  onClick={clearText}
                  disabled={!text}
                  className="ml-auto rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500 transition hover:border-red-200 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Очистить
                </button>
              </div>
            </div>
          </div>
        </div>

        <footer className="mt-5 text-center text-[10px] text-slate-400">
          Voice Pro © 2026
        </footer>
      </section>
    </main>
  );
}
