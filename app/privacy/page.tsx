import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Политика конфиденциальности — Voice Pro Online",
  description:
    "Как Voice Pro Online обрабатывает данные: тексты хранятся локально в браузере, аналитика — через Яндекс Метрику.",
  alternates: { canonical: "/privacy/" },
};

export default function PrivacyPage() {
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
          Политика конфиденциальности
        </h1>

        <p className="mt-2 text-[13px] text-slate-500 dark:text-slate-400">
          Дата обновления: 22 декабря 2026 г.
        </p>

        <div className="mt-6 space-y-5 text-[13.5px] leading-6 text-slate-700 dark:text-slate-300">
          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              1. Общие положения
            </h2>
            <p className="mt-1.5">
              Сервис Voice Pro Online (далее — «Сервис») доступен по адресу
              voiceproonline.ru. Сервис предназначен для голосового ввода и
              редактирования текста в браузере. Политика описывает, какие
              данные обрабатываются при использовании Сервиса.
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              2. Тексты и документы
            </h2>
            <p className="mt-1.5">
              Тексты, которые вы диктуете или набираете, сохраняются локально
              в вашем браузере (localStorage) и не передаются на сервер
              Сервиса. Мы не имеем доступа к содержимому ваших документов.
              Очистка данных браузера или удаление сайта приведёт к удалению
              документов.
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              3. Аналитика и cookie
            </h2>
            <p className="mt-1.5">
              Для анализа посещаемости используется Яндекс Метрика. Сервис
              может собирать обезличенные данные: IP-адрес, тип устройства и
              браузера, источник перехода, действия на странице, cookie.
              Эти данные используются для улучшения Сервиса и не
              идентифицируют вас как личность.
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              4. Обратная связь
            </h2>
            <p className="mt-1.5">
              Если вы отправляете сообщение через форму обратной связи, текст
              обращения и указанный вами контакт передаются на нашу почту
              через сторонний сервис FormSubmit. Используйте форму только для
              сообщений, которые вы готовы передать.
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              5. Ваши права
            </h2>
            <p className="mt-1.5">
              Вы можете в любой момент удалить локальные данные, очистив
              хранилище сайта в настройках браузера. По вопросам обработки
              данных свяжитесь с нами через форму обратной связи.
            </p>
          </section>

          <section>
            <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
              6. Изменения
            </h2>
            <p className="mt-1.5">
              Мы можем обновлять эту политику. Актуальная версия всегда
              доступна на этой странице.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}