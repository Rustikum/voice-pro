export type DocumentItem = {
  id: string;
  title: string;
  content: string;
  text: string;
  updatedAt: number;
};

export type StoredDocument = {
  id?: unknown;
  title?: unknown;
  content?: unknown;
  text?: unknown;
  updatedAt?: unknown;
};

export function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createDocument(): DocumentItem {
  return {
    id: createId(),
    title: "Новый документ",
    content: "",
    text: "",
    updatedAt: Date.now(),
  };
}

export function safeFileName(value: string) {
  return value.trim().replace(/[\\/:*?"<>|]/g, "_") || "Документ";
}

export function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}