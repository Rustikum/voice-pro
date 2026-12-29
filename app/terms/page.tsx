import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Пользовательское соглашение — Voice Pro Online",
  description:
    "Условия использования бесплатного сервиса Voice Pro Online: голосовой ввод и редактор текста.",
  alternates: { canonical: "/terms/" },
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#f5f6fb] px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <article className="mx-auto max-w-3xl rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-900/[0.06] sm:p-10 dark:bg-slate-900 dark:ring-slate-800">
        <Link
          href="/"
          className="text-[12px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          ← На главную
        </Link>

        <h1 className="mt-4 text-2xl font-bold tracking-tight">
          Пользовательское соглашение
        </h1>

        <p className="mt-2 text-[13px] text-slate-500 dark:text-slate-400">
          Дата обновления: 22 декабря 2026 г.
        </p>

        <div className="mt-6 space-y-5 text-[13.5px] leading-6 text-slate-700 dark:text-slate-300">
          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              1. О сервисе
            </h2>
            <p className="mt-1.5">
              Voice Pro Online — бесплатный веб-сервис для голосового ввода
              и редактирования текста. Сервис предоставляется «как есть», без
              гарантий бесперебойной работы и сохранности данных.
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              2. Использование
            </h2>
            <p className="mt-1.5">
              Вы обязуетесь не использовать Сервис для создания материалов,
              нарушающих законодательство, и не предпринимать действий,
              направленных на нарушение работы Сервиса.
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              3. Ответственность
            </h2>
            <p className="mt-1.5">
              Тексты хранятся локально в вашем браузере. Мы не несём
              ответственности за утрату данных из-за очистки браузера,
              сбоев устройства или действий третьих лиц. Рекомендуем
              сохранять важные документы в файлы (TXT, Word, PDF).
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              4. Контент
            </h2>
            <p className="mt-1.5">
              Ответственность за содержание созданных вами текстов лежит на
              вас. Сервис не является средством юридической, медицинской или
              иной профессиональной консультации.
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              5. Изменения
            </h2>
            <p className="mt-1.5">
              Мы можем изменять условия соглашения. Продолжая пользоваться
              Сервисом, вы соглашаетесь с актуальной версией.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}