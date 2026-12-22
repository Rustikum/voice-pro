"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const CONSENT_KEY = "voice-pro:cookie-consent";

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem(CONSENT_KEY);
        if (!saved) setVisible(true);
      } catch {
        setVisible(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const accept = () => {
    try {
      localStorage.setItem(CONSENT_KEY, "accepted");
    } catch {
      // ignore
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95"
      role="dialog"
      aria-label="Согласие на использование cookie"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12px] leading-5 text-slate-600 dark:text-slate-300">
          Мы используем cookie для аналитики (Яндекс Метрика). Тексты
          хранятся в вашем браузере.{" "}
          <Link
            href="/privacy/"
            className="font-medium text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-400"
          >
            Политика конфиденциальности
          </Link>
        </p>

        <button
          type="button"
          onClick={accept}
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-indigo-700"
        >
          Принять
        </button>
      </div>
    </div>
  );
}