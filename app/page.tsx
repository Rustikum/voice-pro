"use client";

import { useEffect, useRef, useState } from "react";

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

const TEXT_STORAGE_KEY = "voice-pro:text";
const MAX_RESTART_ATTEMPTS = 5;
const RESTART_DELAY_MS = 250;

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
  // Пробел после знака ставим только перед буквой, чтобы не портить «1,5»
  result = result.replace(/([,;:!?])(?=[А-Яа-яЁёA-Za-z])/g, "$1 ");
  result = result.replace(/[ \t]{2,}/g, " ");
  result = result.replace(/^[ \t]+/gm, "");

  result = result.replace(
    /(^|[.!?]\s+|\n+)([а-яё])/g,
    (_, prefix, letter) => prefix + letter.toUpperCase()
  );

  return result.trim();
}

export default function Home() {
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [mode, setMode] = useState<RecordingMode>("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const textRef = useRef("");
  const processedIndexesRef = useRef<Set<number>>(new Set());
  const shouldListenRef = useRef(false);
  const restartAttemptsRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);

  // Синхронизация текста с ref + сохранение в localStorage
  const updateText = (value: string) => {
    textRef.current = value;
    setText(value);
    setCopied(false);

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(TEXT_STORAGE_KEY, value);
      } catch {
        // localStorage может быть недоступен (приватный режим, квота)
      }
    }
  };

  // Загрузка сохранённого текста при монтировании
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TEXT_STORAGE_KEY);
      if (saved) {
        textRef.current = saved;
        setText(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  // Освобождение микрофона и таймера при размонтировании
  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      const current = recognitionRef.current;
      recognitionRef.current = null;
      current?.abort();

      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Запуск новой сессии распознавания
  const startRecording = (initialText?: string) => {
    const speechWindow = window as SpeechWindow;
    const SpeechRecognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Ваш браузер не поддерживает голосовой ввод. Попробуйте Google Chrome."
      );
      return;
    }

    // Останавливаем предыдущую сессию, чтобы избежать гонок событий
    const previous = recognitionRef.current;
    recognitionRef.current = null;
    previous?.abort();

    setError("");
    setCopied(false);
    setInterim("");

    if (initialText !== undefined) {
      updateText(initialText);
    }

    processedIndexesRef.current = new Set();
    shouldListenRef.current = true;
    restartAttemptsRef.current = 0;

    try {
      const recognition = new SpeechRecognition();

      recognition.lang = "ru-RU";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return;

        restartAttemptsRef.current = 0;

        let interimText = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;

          if (result.isFinal) {
            // Добавляем каждый окончательный результат только один раз
            if (!processedIndexesRef.current.has(i)) {
              processedIndexesRef.current.add(i);

              const formatted = formatSpeechCommands(transcript);

              if (formatted) {
                const currentText = textRef.current;
                const separator =
                  currentText && !/[\s\n]$/.test(currentText) ? " " : "";

                updateText(currentText + separator + formatted);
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
          setError("Разрешите доступ к микрофону в настройках браузера.");
          return;
        }

        if (event.error === "audio-capture") {
          shouldListenRef.current = false;
          setError("Микрофон не найден или занят другой программой.");
          return;
        }

        if (event.error === "service-not-allowed") {
          shouldListenRef.current = false;
          setError("Служба распознавания недоступна в этом браузере.");
          return;
        }

        if (event.error === "no-speech") {
          // Штатная тишина — не ошибка, авто-перезапуск продолжит слушать
          return;
        }

        if (event.error === "aborted") {
          return;
        }

        if (event.error === "network") {
          setError("Проблема с сетью. Проверьте подключение.");
        } else {
          setError(`Ошибка распознавания: ${event.error}`);
        }

        restartAttemptsRef.current += 1;
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;

        recognitionRef.current = null;
        setInterim("");

        if (shouldListenRef.current) {
          if (restartAttemptsRef.current >= MAX_RESTART_ATTEMPTS) {
            shouldListenRef.current = false;
            setMode("idle");
            setError(
              "Распознавание прервалось. Нажмите «Начать диктовку» ещё раз."
            );
            return;
          }

          window.setTimeout(() => {
            if (shouldListenRef.current && !recognitionRef.current) {
              startRecording();
            }
          }, RESTART_DELAY_MS);
        } else {
          setMode((currentMode) =>
            currentMode === "listening" ? "idle" : currentMode
          );
        }
      };

      recognitionRef.current = recognition;
      recognition.start();

      setMode("listening");
    } catch {
      shouldListenRef.current = false;
      setError("Не удалось запустить микрофон. Попробуйте ещё раз.");
      setMode("idle");
    }
  };

  // Пауза
  const pauseRecording = () => {
    shouldListenRef.current = false;
    setMode("paused");
    setInterim("");
    recognitionRef.current?.stop();
  };

  // Продолжение
  const resumeRecording = () => {
    startRecording();
  };

  // Завершение записи
  const finishRecording = () => {
    shouldListenRef.current = false;
    setMode("idle");
    setInterim("");
    recognitionRef.current?.stop();
  };

  // Новая запись с очисткой текста
  const newRecording = () => {
    startRecording("");
  };

  // Ручное редактирование
  const handleTextChange = (value: string) => {
    updateText(value);
  };

  // Копирование текста
  const copyText = async () => {
    if (!text.trim()) return;

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);

      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }

      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setError("Не удалось скопировать текст.");
    }
  };

  // Очистка редактора
  const clearText = () => {
    shouldListenRef.current = false;

    const current = recognitionRef.current;
    recognitionRef.current = null;
    current?.abort();

    processedIndexesRef.current = new Set();

    updateText("");
    setMode("idle");
    setInterim("");
    setError("");
    setCopied(false);
  };

  const characterCount = text.length;

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900">
      {/* Шапка */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white">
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
              <h1 className="text-xl font-bold tracking-tight">
                Voice <span className="text-blue-600">Pro</span>
              </h1>
              <p className="text-xs text-slate-500">Голосовой ввод текста</p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full bg-green-50 px-3 py-2 text-xs font-medium text-green-700 sm:flex">
            <span className="h-2 w-2 rounded-full bg-green-500" />
            Онлайн-редактор
          </div>
        </div>
      </header>

      {/* Основная часть */}
      <section className="mx-auto max-w-4xl px-5 py-12">
        <div className="mb-9 text-center">
          <div className="mb-3 inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
            Говорите — мы записываем
          </div>

          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Ваш голос. Ваш текст.
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
            Надиктуйте текст, отредактируйте его и скопируйте готовый
            результат.
          </p>
        </div>

        {/* Редактор */}
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="font-semibold">Мой текст</h3>
              <p className="mt-1 text-xs text-slate-400">
                Язык распознавания: русский
              </p>
            </div>

            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">
              {characterCount} символов
            </span>
          </div>

          <div className="p-6">
            <textarea
              value={text}
              onChange={(event) => handleTextChange(event.target.value)}
              placeholder="Здесь появится текст вашей диктовки. Вы также можете напечатать или отредактировать его вручную..."
              className="min-h-[280px] w-full resize-y border-0 bg-transparent text-base leading-8 text-slate-800 outline-none placeholder:text-slate-300 focus:ring-0"
            />

            {interim && (
              <p className="mt-2 text-sm text-blue-500" aria-live="polite">
                {interim}
              </p>
            )}

            {error && (
              <div
                className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600"
                role="alert"
              >
                {error}
              </div>
            )}
          </div>

          {/* Управление */}
          <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-5">
            <div className="flex flex-col items-center gap-4">
              {mode === "idle" && (
                <button
                  onClick={() => startRecording()}
                  className="flex min-w-[220px] items-center justify-center gap-3 rounded-2xl bg-blue-600 px-7 py-4 font-semibold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5 hover:bg-blue-700"
                >
                  <span className="text-xl">🎙</span>
                  Начать диктовку
                </button>
              )}

              {mode === "listening" && (
                <button
                  onClick={pauseRecording}
                  className="flex min-w-[220px] items-center justify-center gap-3 rounded-2xl bg-amber-500 px-7 py-4 font-semibold text-white shadow-lg shadow-amber-200 transition hover:-translate-y-0.5 hover:bg-amber-600"
                >
                  <span className="text-xl">Ⅱ</span>
                  Пауза
                </button>
              )}

              {mode === "paused" && (
                <button
                  onClick={resumeRecording}
                  className="flex min-w-[220px] items-center justify-center gap-3 rounded-2xl bg-blue-600 px-7 py-4 font-semibold text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5 hover:bg-blue-700"
                >
                  <span className="text-xl">▶</span>
                  Продолжить
                </button>
              )}

              <p className="text-xs text-slate-400">
                {mode === "listening"
                  ? "Идёт запись. Говорите в микрофон..."
                  : mode === "paused"
                  ? "Запись приостановлена. Текст сохранён."
                  : "Нажмите кнопку и разрешите доступ к микрофону"}
              </p>

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {mode !== "idle" && (
                  <button
                    onClick={finishRecording}
                    className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-600"
                  >
                    Завершить
                  </button>
                )}

                <button
                  onClick={newRecording}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-blue-600 transition hover:border-blue-300"
                >
                  + Новая запись
                </button>

                <button
                  onClick={copyText}
                  disabled={!text.trim()}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copied ? "✓ Скопировано" : "Копировать текст"}
                </button>

                <button
                  onClick={clearText}
                  disabled={!text && !interim && mode === "idle"}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-500 transition hover:border-red-200 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Очистить
                </button>
              </div>

              <div className="flex gap-5 pt-1 text-xs text-slate-400">
                <span>{wordCount} слов</span>
                <span>{characterCount} символов</span>
              </div>
            </div>
          </div>
        </div>

        {/* Подсказки */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["01", "Говорите", "Надиктуйте нужный текст."],
            ["02", "Редактируйте", "Исправьте текст прямо в поле."],
            ["03", "Копируйте", "Используйте готовый текст."],
          ].map(([number, title, description]) => (
            <div
              key={number}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <span className="text-xs font-bold text-blue-600">{number}</span>

              <h3 className="mt-2 font-semibold">{title}</h3>

              <p className="mt-1 text-sm leading-6 text-slate-500">
                {description}
              </p>
            </div>
          ))}
        </div>

        <footer className="mt-12 text-center text-xs text-slate-400">
          Voice Pro © 2026
        </footer>
      </section>
    </main>
  );
}