"use client";

import { useEffect, useRef, useState } from "react";

/** Замените на свою почту */
const FEEDBACK_EMAIL = "soprano_nady@mail.ru";
const DRAFT_KEY = "voice-pro:feedback-draft";

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

export default function FeedbackModal({ isOpen, onClose }: Props) {
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const copyTimerRef = useRef<number | null>(null);

  // Загрузка черновика (setState откладываем, чтобы не ловить set-state-in-effect)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (!saved) return;

      const parsed = JSON.parse(saved) as {
        message?: string;
        contact?: string;
      };

      const timer = window.setTimeout(() => {
        if (typeof parsed.message === "string") setMessage(parsed.message);
        if (typeof parsed.contact === "string") setContact(parsed.contact);
      }, 0);

      return () => window.clearTimeout(timer);
    } catch {
      // ignore
    }
  }, []);

  // Сохранение черновика (тут setState нет — ошибки не будет)
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ message, contact }));
    } catch {
      // ignore
    }
  }, [message, contact]);

  // Очистка таймера копирования при размонтировании
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  // Закрытие со сбросом статусов
  const handleClose = () => {
    setError("");
    setSent(false);
    setSending(false);
    setCopied(false);
    onClose();
  };

  const buildMessage = () => {
    const lines = [
      message.trim(),
      "",
      contact.trim() ? `Контакт для ответа: ${contact.trim()}` : "",
      `Страница: ${typeof window !== "undefined" ? window.location.href : ""}`,
      `Браузер: ${typeof navigator !== "undefined" ? navigator.userAgent : ""}`,
    ].filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""));

    return lines.join("\n").trim();
  };

  const sendViaMailto = () => {
    if (!message.trim()) return;

    const subject = encodeURIComponent("Voice Pro — обратная связь");
    const body = encodeURIComponent(buildMessage());

    window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${subject}&body=${body}`;
  };

  const sendViaFormSubmit = async () => {
    if (!message.trim() || sending) return;

    setSending(true);
    setError("");
    setSent(false);

    try {
      const response = await fetch(
        `https://formsubmit.co/ajax/${encodeURIComponent(FEEDBACK_EMAIL)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            _subject: "Voice Pro — обратная связь",
            message: message.trim(),
            contact: contact.trim() || "не указан",
            page: typeof window !== "undefined" ? window.location.href : "",
          }),
        }
      );

      if (!response.ok) throw new Error("Ошибка отправки");

      setSent(true);
      setMessage("");
      setContact("");
    } catch {
      setError(
        "Не удалось отправить с сайта. Попробуйте кнопку «Открыть в почтовом клиенте»."
      );
    } finally {
      setSending(false);
    }
  };

  const copyMessage = async () => {
    if (!message.trim()) return;

    try {
      await navigator.clipboard.writeText(buildMessage());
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Обратная связь"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4">
          <div>
            <h3 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
              Обратная связь
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Опишите проблему или предложение — мы всё прочитаем.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>

        <div className="space-y-3 px-5 pb-5">
          <textarea
            autoFocus
            value={message}
            onChange={(event) => {
              setMessage(event.target.value);
              setSent(false);
            }}
            placeholder="Что не работает или чего не хватает?"
            className="min-h-[120px] w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] leading-5 text-slate-800 outline-none transition focus:border-indigo-300 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          <input
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            placeholder="Контакт для ответа (email или Telegram) — необязательно"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[13px] text-slate-800 outline-none transition focus:border-indigo-300 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
          />

          {sent && (
            <div className="rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-[12px] text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              Спасибо! Сообщение отправлено.
            </div>
          )}

          {error && (
            <div
              className="rounded-2xl bg-rose-50 px-3.5 py-2.5 text-[12px] text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
              role="alert"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={sendViaFormSubmit}
              disabled={!message.trim() || sending}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-4 py-2.5 text-[12px] font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {sending ? "Отправляем…" : "Отправить с сайта"}
            </button>

            <button
              type="button"
              onClick={sendViaMailto}
              disabled={!message.trim()}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-[12px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Открыть в почте
            </button>

            <button
              type="button"
              onClick={copyMessage}
              disabled={!message.trim()}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-[12px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {copied ? "✓ Скопировано" : "Скопировать"}
            </button>
          </div>

          <p className="text-[11px] leading-4 text-slate-400 dark:text-slate-500">
            Или напишите напрямую:{" "}
            <a
              href={`mailto:${FEEDBACK_EMAIL}`}
              className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {FEEDBACK_EMAIL}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}