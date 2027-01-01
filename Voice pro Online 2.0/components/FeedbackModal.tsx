"use client";

import { useEffect, useState } from "react";

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

const FEEDBACK_EMAIL = "soprano_nady@mail.ru";

export default function FeedbackModal({ isOpen, onClose }: Props) {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setSent(false);
      setError("");
      setMessage("");
      setSending(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    const trimmed = message.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError("");

    try {
      const response = await fetch(
        `https://formsubmit.co/ajax/${FEEDBACK_EMAIL}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            message: trimmed,
            _subject: "Отзыв Voice Pro Online",
            _template: "table",
            _captcha: "false",
          }),
        }
      );

      if (response.ok) {
        setSent(true);
        setMessage("");
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (err) {
      console.error("Feedback send error:", err);
      setError(
        `Не удалось отправить сообщение. Напишите напрямую на ${FEEDBACK_EMAIL}`
      );
    } finally {
      setSending(false);
    }
  };

  const handleMailtoFallback = () => {
    const trimmed = message.trim();
    if (!trimmed) return;
    const subject = encodeURIComponent("Отзыв Voice Pro Online");
    const body = encodeURIComponent(trimmed);
    window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${subject}&body=${body}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Обратная связь"
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
              Обратная связь
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Расскажите об ошибке или предложите улучшение.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть"
          >
            ✕
          </button>
        </div>

        {sent ? (
          <div className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-[12px] text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            Спасибо! Ваше сообщение отправлено.
          </div>
        ) : (
          <>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              placeholder="Ваше сообщение…"
              disabled={sending}
              className="mt-4 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-[12.5px] text-slate-800 outline-none focus:border-indigo-300 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            {error && (
              <p className="mt-2 text-[11.5px] text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-3 py-1.5 text-[12px] font-medium text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Отмена
              </button>

              {error && (
                <button
                  type="button"
                  onClick={handleMailtoFallback}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Написать письмо
                </button>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                disabled={!message.trim() || sending}
                className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sending ? "Отправка…" : "Отправить"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}