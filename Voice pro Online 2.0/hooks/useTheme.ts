"use client";

import { useEffect, useState } from "react";
import { THEME_STORAGE_KEY } from "@/lib/documents/storage";

export function useTheme() {
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [ready, setReady] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(16);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      const dark = saved === "dark";
      setIsDarkTheme(dark);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
    } catch {
      // ignore
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;

    document.documentElement.classList.toggle("dark", isDarkTheme);
    document.documentElement.style.colorScheme = isDarkTheme ? "dark" : "light";

    try {
      localStorage.setItem(
        THEME_STORAGE_KEY,
        isDarkTheme ? "dark" : "light"
      );
    } catch {
      // ignore
    }
  }, [isDarkTheme, ready]);

  return {
    isDarkTheme,
    setIsDarkTheme,
    editorFontSize,
    setEditorFontSize,
  };
}