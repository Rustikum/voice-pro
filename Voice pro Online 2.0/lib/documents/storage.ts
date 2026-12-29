import type { DocumentItem, StoredDocument } from "./model";
import { createDocument } from "./model";
import {
  htmlToPlainText,
  looksLikeHtml,
  plainTextToHtml,
} from "@/lib/text/htmlText";

export const STORAGE_KEY = "voice-pro:documents";
export const ACTIVE_DOCUMENT_KEY = "voice-pro:active-document";
export const THEME_STORAGE_KEY = "voice-pro:theme";
export const SAVE_DELAY_MS = 350;

export function normalizeStoredDocuments(parsed: unknown): DocumentItem[] {
  if (!Array.isArray(parsed)) return [];

  return (parsed as StoredDocument[])
    .filter(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.title === "string"
    )
    .map((item) => {
      const rawContent =
        typeof item.content === "string" ? item.content : "";
      const content = looksLikeHtml(rawContent)
        ? rawContent
        : plainTextToHtml(rawContent);

      return {
        id: item.id as string,
        title: item.title as string,
        content,
        text: htmlToPlainText(content),
        updatedAt:
          typeof item.updatedAt === "number" && item.updatedAt > 0
            ? item.updatedAt
            : Date.now(),
      };
    });
}

export function loadDocumentsFromStorage(): {
  documents: DocumentItem[];
  activeId: string;
} {
  try {
    const savedDocuments = localStorage.getItem(STORAGE_KEY);
    const savedActiveId = localStorage.getItem(ACTIVE_DOCUMENT_KEY);

    let parsedDocuments: DocumentItem[] = [];

    if (savedDocuments) {
      const parsed = JSON.parse(savedDocuments);
      parsedDocuments = normalizeStoredDocuments(parsed);
    }

    if (parsedDocuments.length === 0) {
      parsedDocuments = [createDocument()];
    }

    const selectedDocument = parsedDocuments.find(
      (document) => document.id === savedActiveId
    );

    const selectedId = selectedDocument
      ? selectedDocument.id
      : parsedDocuments[0].id;

    return { documents: parsedDocuments, activeId: selectedId };
  } catch {
    const firstDocument = createDocument();
    return { documents: [firstDocument], activeId: firstDocument.id };
  }
}

export function saveDocumentsToStorage(
  documents: DocumentItem[],
  activeId: string
) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
  localStorage.setItem(ACTIVE_DOCUMENT_KEY, activeId);
}