"use client";

import { useEffect } from "react";

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

const SECTIONS = [
  {
    title: "Быстрый старт",
    items: [
      "Нажмите «Диктовать» и разрешите доступ к микрофону (Chrome или Edge, HTTPS).",
      "Говорите обычным голосом — текст появится в редакторе.",
      "Чтобы остановить запись, нажмите «Остановить диктовку».",
      "Документы сохраняются автоматически в вашем браузере.",
    ],
  },
  {
    title: "Голосовые команды",
    items: [
      "«запятая» → , · «точка» → . · «вопросительный знак» → ? · «восклицательный знак» → !",
      "«двоеточие» → : · «точка с запятой» → ; · «тире» → — · «многоточие» → …",
      "«открыть кавычки» / «закрыть кавычки» → « »",
      "«открыть скобку» / «закрыть скобку» → ( )",
      "«с новой строки» → перенос · «новый абзац» → новый абзац",
      "Числа словами: «двадцать один» → 21.",
    ],
  },
  {
    title: "Форматирование и отмена",
    items: [
      "Выделите фрагмент и нажмите «Ж», «Ч» или квадратик маркера.",
      "Повторное нажатие на активный цвет маркера снимает выделение.",
      "«Форматировать» расставляет пробелы и заглавные буквы.",
      "«Отменить» или Ctrl+Z возвращает последнее действие: удаление, вставку, форматирование.",
    ],
  },
  {
    title: "Микрофон и стабильность",
    items: [
      "При обрыве связи распознавание перезапускается автоматически (до 15 попыток).",
      "Если текст перестал появляться — нажмите «Остановить» и снова «Диктовать».",
      "Web Speech API зависит от браузера, поэтому идеальная непрерывность не гарантируется.",
      "На iOS Safari распознавание нестабильно — используйте Chrome/Edge.",
    ],
  },
  {
    title: "Документы и экспорт",
    items: [
      "«Мои документы» открывается справа: создать, переименовать (двойной клик) или удалить.",
      "TXT — чистый текст. Word — с форматированием. PDF — для печати и отправки.",
      "Тексты не отправляются на сервер и хранятся только в вашем браузере.",
    ],
  },
];

export function HelpModal({ isOpen, onClose }: Props) {
  useEffect(() => {
    if (!isOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Инструкция Voice Pro Online"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-3.5 sm:px-5 dark:border-slate-800">
          <div>
            <h3 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
              Как пользоваться
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Короткие разделы по работе с голосовым редактором.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть"
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto px-3.5 py-3.5 sm:px-5">
          <div className="space-y-2">
            {SECTIONS.map((section, index) => (
              <details
                key={section.title}
                open={index === 0}
                className="group rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-700/70 dark:bg-slate-800/50"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[12.5px] font-semibold text-slate-800 dark:text-slate-200">
                  <span>{section.title}</span>
                  <span className="text-slate-400 transition group-open:rotate-90">
                    ▸
                  </span>
                </summary>

                <ul className="mt-2 space-y-1.5 pl-1">
                  {section.items.map((line, i) => (
                    <li
                      key={i}
                      className="text-[11.5px] leading-5 text-slate-600 dark:text-slate-400"
                    >
                      • {line}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}