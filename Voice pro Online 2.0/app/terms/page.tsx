import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          ← На главную
        </Link>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          Voice Pro Online
        </span>
      </div>

      <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Пользовательское соглашение
        </h1>
        <p className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
          Последнее обновление: декабрь 2026
        </p>

        <div className="mt-5 space-y-4 text-[12.5px] leading-6 text-slate-600 dark:text-slate-300">
          <p>
            Настоящее соглашение регулирует использование сервиса Voice Pro
            Online (далее — Сервис). Начиная пользоваться Сервисом, вы
            соглашаетесь с условиями ниже.
          </p>

          <h2 className="pt-2 text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            1. Описание сервиса
          </h2>
          <p>
            Сервис предоставляет возможность голосового ввода текста,
            редактирования, форматирования и экспорта документов в TXT, Word и
            PDF. Сервис предоставляется бесплатно и «как есть».
          </p>

          <h2 className="pt-2 text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            2. Хранение данных
          </h2>
          <p>
            Документы хранятся локально в вашем браузере. Мы не гарантируем
            сохранность данных при очистке браузера, смене устройства или
            отключённом localStorage. Рекомендуем своевременно экспортировать
            важные тексты.
          </p>

          <h2 className="pt-2 text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            3. Ограничения и ответственность
          </h2>
          <p>
            Сервис может содержать ошибки, а распознавание речи зависит от
            браузера и сети. Мы не несём ответственности за возможные убытки,
            связанные с использованием или невозможностью использования
            Сервиса.
          </p>

          <h2 className="pt-2 text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            4. Допустимое использование
          </h2>
          <p>
            Запрещается использовать Сервис для создания материалов,
            нарушающих законодательство, а также пытаться нарушить работу
            Сервиса или обойти технические ограничения.
          </p>

          <h2 className="pt-2 text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            5. Изменения
          </h2>
          <p>
            Мы можем изменять условия соглашения и функциональность Сервиса.
            Актуальная версия всегда доступна на этой странице.
          </p>

          <h2 className="pt-2 text-[14px] font-semibold text-slate-900 dark:text-slate-100">
            6. Контакты
          </h2>
          <p>
            Вопросы по соглашению:{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              feedback@voiceproonline.ru
            </span>
            .
          </p>
        </div>
      </article>
    </div>
  );
}