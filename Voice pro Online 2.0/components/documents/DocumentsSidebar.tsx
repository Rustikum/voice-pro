"use client";

import { useEffect, useState } from "react";
import type { DocumentItem } from "@/lib/documents/model";
import { formatDate } from "@/lib/documents/model";

type Props = {
  documents: DocumentItem[];
  activeId: string;
  isOpen: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
};

export function DocumentsSidebar({
  documents,
  activeId,
  isOpen,
  onClose,
  onSelect,
  onAdd,
  onRename,
  onDelete,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const startRename = (doc: DocumentItem) => {
    setEditingId(doc.id);
    setRenameValue(doc.title);
  };

  const saveRename = (id: string) => {
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setEditingId(null);
      setRenameValue("");
      return;
    }
    onRename(id, trimmed);
    setEditingId(null);
    setRenameValue("");
  };

  return (
    <>
      {/* Затемнение под шапкой */}
      <div
        aria-hidden
        onClick={onClose}
        className={`fixed inset-x-0 bottom-0 top-14 z-40 bg-slate-950/50 backdrop-blur-sm transition-opacity duration-300 sm:top-16 ${
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      />

      {/* Выезжающая панель справа */}
      <aside
        aria-label="Мои документы"
        className={`fixed bottom-0 right-0 top-14 z-50 flex w-[min(92vw,380px)] transform flex-col border-l border-slate-200 bg-white shadow-2xl transition-transform duration-300 ease-out sm:top-16 dark:border-slate-800 dark:bg-slate-900 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Мои документы
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Всего: {documents.length} · хранятся локально
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть панель"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onAdd();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-[12.5px] font-semibold text-white shadow-sm transition hover:bg-indigo-500"
          >
            + Новый документ
          </button>
        </div>

        <ul className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
          {documents.map((doc) => {
            const isActive = doc.id === activeId;
            const isEditing = editingId === doc.id;

            return (
              <li key={doc.id}>
                <div
                  className={`group flex items-center gap-2 rounded-xl border px-3 py-2.5 transition ${
                    isActive
                      ? "border-indigo-400/60 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-200"
                      : "border-transparent bg-slate-50 text-slate-700 hover:border-slate-200 hover:bg-slate-100 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                  }`}
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => saveRename(doc.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveRename(doc.id);
                        if (e.key === "Escape") {
                          setEditingId(null);
                          setRenameValue("");
                        }
                      }}
                      className="min-w-0 flex-1 rounded-md border border-indigo-300 bg-white px-2 py-1 text-[12px] text-slate-900 outline-none dark:border-indigo-500/60 dark:bg-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(doc.id);
                        onClose();
                      }}
                      onDoubleClick={() => startRename(doc)}
                      title="Клик — открыть, двойной клик — переименовать"
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-[12.5px] font-medium">
                        {doc.title}
                      </p>
                      <p className="truncate text-[10.5px] opacity-65">
                        {formatDate(doc.updatedAt)} ·{" "}
                        {doc.text.trim()
                          ? `${doc.text.trim().split(/\s+/).length} сл.`
                          : "пусто"}
                      </p>
                    </button>
                  )}

                  {!isEditing && (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => startRename(doc)}
                        aria-label="Переименовать"
                        title="Переименовать"
                        className="rounded-md p-1 text-slate-400 opacity-0 transition hover:bg-slate-200 hover:text-slate-700 group-hover:opacity-100 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(doc.id)}
                        aria-label="Удалить документ"
                        title="Удалить"
                        className="rounded-md p-1 text-slate-400 opacity-0 transition hover:bg-rose-100 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </aside>
    </>
  );
}