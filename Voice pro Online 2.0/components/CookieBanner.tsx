"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "voice-pro:cookie-accepted";

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {
      // ignore
    }
  }, []);

  if (!visible) return null;

  const accept = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setVisible(false);
  };

  return (
    <div className="fixed bottom-3 left-1/2 z-[80] w-[min(92vw,600px)] -translate-x-1/2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 text-[12px] text-slate-600 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-300">
      <div className="flex items-center gap-3">
        <p className="flex-1 leading-5">
          Мы используем cookie и локальное хранилище браузера для работы
          редактора и статистики. Подробнее —{" "}
          <Link
            href="/privacy"
            className="font-medium text-indigo-600 underline hover:text-indigo-500 dark:text-indigo-400"
          >
            политика конфиденциальности
          </Link>
          .
        </p>
        <button
          type="button"
          onClick={accept}
          className="shrink-0 rounded-xl bg-indigo-600 px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-indigo-700"
        >
          Принять
        </button>
      </div>
    </div>
  );
}