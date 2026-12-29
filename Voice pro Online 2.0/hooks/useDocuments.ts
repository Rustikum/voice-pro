"use client";

import { useEffect, useRef, useState } from "react";
import type { DocumentItem } from "@/lib/documents/model";
import { createDocument } from "@/lib/documents/model";
import {
  loadDocumentsFromStorage,
  saveDocumentsToStorage,
  SAVE_DELAY_MS,
} from "@/lib/documents/storage";

export function useDocuments() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [activeDocumentId, setActiveDocumentId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const documentsRef = useRef<DocumentItem[]>([]);
  const activeDocumentIdRef = useRef("");

  useEffect(() => {
    const { documents: loadedDocs, activeId } = loadDocumentsFromStorage();

    documentsRef.current = loadedDocs;
    activeDocumentIdRef.current = activeId;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDocuments(loadedDocs);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActiveDocumentId(activeId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;

    const timer = window.setTimeout(() => {
      try {
        saveDocumentsToStorage(documents, activeDocumentId);
      } catch {
        setError("Не удалось сохранить документы в браузере.");
      }
    }, SAVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [documents, activeDocumentId, loaded]);

  useEffect(() => {
    const flush = () => {
      try {
        saveDocumentsToStorage(
          documentsRef.current,
          activeDocumentIdRef.current
        );
      } catch {
        // ignore
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const updateDocuments = (next: DocumentItem[]) => {
    documentsRef.current = next;
    setDocuments(next);
  };

  const addDocument = () => {
    const newDocument = createDocument();
    const next = [newDocument, ...documentsRef.current];

    updateDocuments(next);
    activeDocumentIdRef.current = newDocument.id;
    setActiveDocumentId(newDocument.id);
    setError("");

    return newDocument;
  };

  const selectDocument = (id: string) => {
    if (id === activeDocumentIdRef.current) return;

    activeDocumentIdRef.current = id;
    setActiveDocumentId(id);
    setError("");
  };

  const renameDocument = (id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Название документа не может быть пустым.");
      return;
    }

    updateDocuments(
      documentsRef.current.map((document) =>
        document.id === id
          ? { ...document, title: trimmed, updatedAt: Date.now() }
          : document
      )
    );
    setError("");
  };

  const deleteDocument = (id: string) => {
    const target = documentsRef.current.find((document) => document.id === id);
    if (!target) return;

    const confirmed = window.confirm(
      `Удалить документ «${target.title}»? Это действие нельзя отменить.`
    );
    if (!confirmed) return;

    let remaining = documentsRef.current.filter(
      (document) => document.id !== id
    );

    if (remaining.length === 0) {
      remaining = [createDocument()];
    }

    const nextActive =
      remaining.find((document) => document.id === activeDocumentIdRef.current) ??
      remaining[0];

    updateDocuments(remaining);
    activeDocumentIdRef.current = nextActive.id;
    setActiveDocumentId(nextActive.id);
    setError("");
  };

  const activeDocument = documents.find(
    (document) => document.id === activeDocumentId
  );

  return {
    documents,
    activeDocument,
    activeDocumentId,
    loaded,
    error,
    setError,
    documentsRef,
    activeDocumentIdRef,
    updateDocuments,
    setActiveDocumentId,
    addDocument,
    selectDocument,
    renameDocument,
    deleteDocument,
  };
}