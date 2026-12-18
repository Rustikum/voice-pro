"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Document,
  Packer,
  Paragraph,
  ShadingType,
  TextRun,
  UnderlineType,
} from "docx";

/* ------------------------------- Типы ------------------------------- */

type DocumentItem = {
  id: string;
  title: string;
  /** HTML редактора: хранит жирный, подчёркивание и цветной маркер */
  content: string;
  /** Плоский текст: счётчики, превью в списке, TXT и буфер обмена */
  text: string;
  updatedAt: number;
};

type StoredDocument = {
  id?: unknown;
  title?: unknown;
  content?: unknown;
  text?: unknown;
  updatedAt?: unknown;
};

type SpeechResult = {
  isFinal: boolean;
  0: { transcript: string };
};

type SpeechEvent = {
  results: ArrayLike<SpeechResult>;
  resultIndex: number;
};

type SpeechErrorEvent = {
  error: string;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

type RecordingMode = "idle" | "listening" | "paused";

type Rgb = { r: number; g: number; b: number };

/* ------------------------------ Константы ---------------------------- */

const STORAGE_KEY = "voice-pro:documents";
const ACTIVE_DOCUMENT_KEY = "voice-pro:active-document";
const MAX_RESTART_ATTEMPTS = 8;
const RESTART_DELAY_MS = 300;
const SAVE_DELAY_MS = 350;

const HIGHLIGHT_COLORS = [
  { key: "red", label: "Красный", color: "#fca5a5" },
  { key: "yellow", label: "Жёлтый", color: "#fde047" },
  { key: "green", label: "Зелёный", color: "#86efac" },
] as const;

const SYMBOLS: { label: string; value: string; command?: string }[] = [
  { label: ",", value: ",", command: "запятая" },
  { label: ".", value: ".", command: "точка" },
  { label: "?", value: "?", command: "вопросительный знак" },
  { label: "!", value: "!", command: "восклицательный знак" },
  { label: ":", value: ":", command: "двоеточие" },
  { label: ";", value: ";", command: "точка с запятой" },
  { label: "—", value: " — ", command: "тире" },
  { label: "…", value: "…", command: "многоточие" },
  { label: "«", value: "«", command: "открыть кавычки" },
  { label: "»", value: "»", command: "закрыть кавычки" },
  { label: "(", value: "(", command: "открыть скобку" },
  { label: ")", value: ")", command: "закрыть скобку" },
];

const SPEECH_COMMAND_HINTS: {
  symbol: string;
  name: string;
  commands: string[];
}[] = [
  { symbol: ",", name: "Запятая", commands: ["запятая"] },
  { symbol: ".", name: "Точка", commands: ["точка"] },
  { symbol: "?", name: "Вопросительный знак", commands: ["вопросительный знак"] },
  { symbol: "!", name: "Восклицательный знак", commands: ["восклицательный знак"] },
  { symbol: ":", name: "Двоеточие", commands: ["двоеточие"] },
  { symbol: ";", name: "Точка с запятой", commands: ["точка с запятой"] },
  { symbol: "—", name: "Тире", commands: ["тире"] },
  { symbol: "…", name: "Многоточие", commands: ["многоточие"] },
  { symbol: "«", name: "Открыть кавычки", commands: ["открыть кавычки"] },
  { symbol: "»", name: "Закрыть кавычки", commands: ["закрыть кавычки"] },
  {
    symbol: "(",
    name: "Скобка открывающая",
    commands: ["открыть скобку", "открывающая скобка", "открыть скобки"],
  },
  {
    symbol: ")",
    name: "Скобка закрывающая",
    commands: ["закрыть скобку", "закрывающая скобка", "закрыть скобки"],
  },
  { symbol: "↵", name: "Новая строка", commands: ["с новой строки", "новая строка"] },
  { symbol: "¶", name: "Новый абзац", commands: ["новый абзац"] },
];

/* --------------------------- Базовые утилиты ------------------------- */

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createDocument(): DocumentItem {
  return {
    id: createId(),
    title: "Новый документ",
    content: "",
    text: "",
    updatedAt: Date.now(),
  };
}

function safeFileName(value: string) {
  return value.trim().replace(/[\\/:*?"<>|]/g, "_") || "Документ";
}

function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Есть ли в строке настоящая HTML-разметка (а не просто текст со знаком «<»). */
function looksLikeHtml(value: string) {
  return /<\/?[a-z][\w-]*(\s[^>]*)?\/?>/i.test(value);
}

/** Плоский текст -> HTML редактора: абзацы и переносы строк. */
function plainTextToHtml(value: string) {
  const normalized = value.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) return "";

  return normalized
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/* ------------------------- HTML <-> плоский текст -------------------- */

const BLOCK_TAGS = /^(P|DIV|LI|H1|H2|H3|H4|H5|H6|BLOCKQUOTE)$/;

function htmlToPlainText(html: string): string {
  if (typeof document === "undefined") return "";

  const container = document.createElement("div");
  container.innerHTML = html;

  const out: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push(node.textContent || "");
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName;

    if (tag === "BR") {
      out.push("\n");
      return;
    }

    const isBlock = BLOCK_TAGS.test(tag);

    if (isBlock && out.length > 0 && !out[out.length - 1].endsWith("\n")) {
      out.push("\n");
    }

    el.childNodes.forEach(walk);

    if (isBlock) {
      out.push("\n");
    }
  };

  container.childNodes.forEach(walk);

  return out.join("").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Аккуратная расстановка пробелов и регистра без потери разметки.
 * Работает по текстовым узлам, поэтому жирный/подчёркивание/маркер остаются на месте.
 */
function formatHtmlTextPreservingMarkup(html: string): string {
  if (typeof document === "undefined") return html;

  const container = document.createElement("div");
  container.innerHTML = html;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];

  let current = walker.nextNode();
  while (current) {
    textNodes.push(current as Text);
    current = walker.nextNode();
  }

  for (const node of textNodes) {
    let value = node.nodeValue || "";

    value = value.replace(/\r\n/g, "\n");
    value = value.replace(/[ \t]+/g, " ");
    value = value.replace(/[ \t]+([,.;:!?])/g, "$1");
    // Не разрываем числа вроде 12:30 или 3,14
    value = value.replace(/([,;:!?])(?=[^\s\d])/g, "$1 ");
    value = value.replace(/([.!?])(?=[А-Яа-яЁёA-Za-z])/g, "$1 ");
    value = value.toLowerCase();

    node.nodeValue = value;
  }

  const state = { capitalizeNext: true };
  const neutralChars = new Set([
    " ",
    "\t",
    "\n",
    "«",
    "»",
    '"',
    "'",
    "(",
    ")",
    "[",
    "]",
    "—",
    "-",
    "…",
  ]);

  const processTextNode = (text: string) => {
    let result = "";

    for (const ch of text) {
      if (state.capitalizeNext) {
        if (/[а-яёa-z]/.test(ch)) {
          result += ch.toUpperCase();
          state.capitalizeNext = false;
          continue;
        }

        if (/[.!?]/.test(ch)) {
          result += ch;
          state.capitalizeNext = true;
          continue;
        }

        result += ch;

        if (!neutralChars.has(ch)) {
          state.capitalizeNext = false;
        }

        continue;
      }

      result += ch;

      if (/[.!?]/.test(ch)) {
        state.capitalizeNext = true;
      }
    }

    return result;
  };

  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      node.nodeValue = processTextNode(node.nodeValue || "");
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName;

    if (tag === "BR") {
      state.capitalizeNext = true;
      return;
    }

    const isBlock = BLOCK_TAGS.test(tag);

    if (isBlock) {
      state.capitalizeNext = true;
    }

    el.childNodes.forEach(visit);

    if (isBlock) {
      state.capitalizeNext = true;
    }
  };

  container.childNodes.forEach(visit);

  return container.innerHTML;
}

/* ------------------------------ Цвета -------------------------------- */

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace("#", "");
  const value = parseInt(clean, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function parseRgb(color: string): Rgb | null {
  if (!color) return null;

  if (color.startsWith("#")) {
    const clean = color.slice(1);
    if (clean.length === 3) {
      return {
        r: parseInt(clean[0] + clean[0], 16),
        g: parseInt(clean[1] + clean[1], 16),
        b: parseInt(clean[2] + clean[2], 16),
      };
    }
    if (clean.length === 6) return hexToRgb(clean);
    return null;
  }

  const match = color.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!match) return null;

  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
  };
}

function cssColorToHex(color: string): string | undefined {
  const parsed = parseRgb(color);
  if (!parsed) return undefined;

  const toHex = (value: number) =>
    Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0");

  return `${toHex(parsed.r)}${toHex(parsed.g)}${toHex(parsed.b)}`.toUpperCase();
}

function hasBackground(element: Element, target: Rgb) {
  if (!(element instanceof HTMLElement)) return false;
  const parsed = parseRgb(element.style.backgroundColor || "");
  return (
    !!parsed &&
    parsed.r === target.r &&
    parsed.g === target.g &&
    parsed.b === target.b
  );
}

function findColoredAncestor(
  node: Node,
  editor: HTMLElement,
  target: Rgb
): HTMLElement | null {
  let current: Node | null =
    node.nodeType === Node.TEXT_NODE ? node.parentNode : node;

  while (current && current !== editor) {
    if (current.nodeType === Node.ELEMENT_NODE && hasBackground(current as Element, target)) {
      return current as HTMLElement;
    }
    current = current.parentNode;
  }

  return null;
}

/** Снимает указанный фон с элементов фрагмента (лишние пустые span разворачивает). */
function stripBackground(root: Node, target: Rgb) {
  const elements: HTMLElement[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);

  let node = walker.nextNode();
  while (node) {
    elements.push(node as HTMLElement);
    node = walker.nextNode();
  }

  for (const element of elements) {
    if (!hasBackground(element, target)) continue;

    element.style.backgroundColor = "";

    if (
      element.tagName === "SPAN" &&
      !element.getAttribute("style")?.trim() &&
      !element.getAttribute("class")
    ) {
      const parent = element.parentNode;
      if (!parent) continue;

      while (element.firstChild) {
        parent.insertBefore(element.firstChild, element);
      }
      parent.removeChild(element);
    }
  }
}

/** Убирает пустые span-обёртки, оставшиеся после разрезания выделения. */
function dropEmptySpans(root: Node) {
  if (!(root instanceof HTMLElement)) return;

  root.querySelectorAll("span").forEach((span) => {
    if (!span.textContent && !span.querySelector("br")) {
      span.remove();
    }
  });
}

/**
 * Снимает выделение цветом только с выделенного куска:
 * режет родительский span на «до / выделение / после».
 */
function removeHighlightFromRange(
  range: Range,
  editor: HTMLElement,
  target: Rgb
) {
  const element = findColoredAncestor(range.startContainer, editor, target);
  if (!element) return false;
  if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) {
    return false;
  }

  const afterRange = document.createRange();
  afterRange.setStart(range.endContainer, range.endOffset);
  afterRange.setEnd(element, element.childNodes.length);
  const afterFragment = afterRange.extractContents();

  const right = element.cloneNode(false) as HTMLElement;
  right.appendChild(afterFragment);

  const middleFragment = range.extractContents();
  stripBackground(middleFragment, target);

  const first = middleFragment.firstChild;
  const last = middleFragment.lastChild;

  const parent = element.parentNode;
  if (!parent) return false;

  const reference = element.nextSibling;

  parent.insertBefore(middleFragment, reference);
  if (right.childNodes.length > 0) {
    parent.insertBefore(right, reference);
  }

  if (element.childNodes.length === 0) {
    parent.removeChild(element);
  }

  if (first && last) {
    const nextRange = document.createRange();
    nextRange.setStartBefore(first);
    nextRange.setEndAfter(last);

    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(nextRange);
    }
  }

  dropEmptySpans(parent);

  return true;
}

/** Запасной вариант, если браузер не умеет execCommand("hiliteColor"). */
function wrapRangeWithBackground(range: Range, hex: string) {
  const span = document.createElement("span");
  span.style.backgroundColor = hex;

  try {
    range.surroundContents(span);
  } catch {
    const fragment = range.extractContents();
    span.appendChild(fragment);
    range.insertNode(span);
  }

  const selection = window.getSelection();
  if (selection) {
    const nextRange = document.createRange();
    nextRange.selectNodeContents(span);
    selection.removeAllRanges();
    selection.addRange(nextRange);
  }
}

/* ------------------------- Экспорт в Word из HTML -------------------- */

type DocxRun = {
  text: string;
  bold?: boolean;
  underline?: boolean;
  highlight?: string;
  break?: boolean;
};

const DOCX_BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "LI",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
]);

function collectDocxRuns(
  node: Node,
  style: { bold?: boolean; underline?: boolean; highlight?: string },
  runs: DocxRun[]
) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || "";
    if (text) runs.push({ text, ...style });
    return;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return;

  const el = node as HTMLElement;
  const tag = el.tagName;

  if (tag === "BR") {
    runs.push({ text: "", break: true, ...style });
    return;
  }

  const nextStyle = { ...style };

  if (
    tag === "STRONG" ||
    tag === "B" ||
    el.style.fontWeight === "bold" ||
    Number(el.style.fontWeight) >= 600
  ) {
    nextStyle.bold = true;
  }

  if (
    tag === "U" ||
    (el.style.textDecoration || "").includes("underline") ||
    (el.style.textDecorationLine || "").includes("underline")
  ) {
    nextStyle.underline = true;
  }

  const bg = el.style.backgroundColor || el.style.background;
  if (bg) {
    const hex = cssColorToHex(bg);
    if (hex && hex !== "FFFFFF" && hex !== "FFF") {
      nextStyle.highlight = hex;
    }
  }

  el.childNodes.forEach((child) => collectDocxRuns(child, nextStyle, runs));
}

function htmlToDocxParagraphs(html: string): Paragraph[] {
  if (typeof document === "undefined") {
    return [new Paragraph({ children: [new TextRun(" ")] })];
  }

  const container = document.createElement("div");
  container.innerHTML = html;

  const blocks: HTMLElement[] = [];
  let inlineBuffer: Node[] = [];

  const flushInline = () => {
    if (inlineBuffer.length === 0) return;

    const div = document.createElement("div");
    inlineBuffer.forEach((node) => div.appendChild(node.cloneNode(true)));
    blocks.push(div);
    inlineBuffer = [];
  };

  container.childNodes.forEach((child) => {
    if (
      child.nodeType === Node.ELEMENT_NODE &&
      DOCX_BLOCK_TAGS.has((child as HTMLElement).tagName)
    ) {
      flushInline();
      blocks.push(child as HTMLElement);
    } else {
      inlineBuffer.push(child);
    }
  });

  flushInline();

  if (blocks.length === 0) {
    blocks.push(document.createElement("div"));
  }

  const paragraphs: Paragraph[] = [];

  for (const block of blocks) {
    const runs: DocxRun[] = [];
    block.childNodes.forEach((child) => collectDocxRuns(child, {}, runs));

    if (runs.length === 0) {
      paragraphs.push(new Paragraph({ children: [new TextRun({ text: " " })] }));
      continue;
    }

    const textRuns: TextRun[] = [];

    for (const run of runs) {
      if (run.break) {
        textRuns.push(new TextRun({ break: 1 }));
        continue;
      }

      const lines = run.text.split("\n");

      lines.forEach((line, index) => {
        if (index > 0) textRuns.push(new TextRun({ break: 1 }));
        if (!line) return;

        textRuns.push(
          new TextRun({
            text: line,
            bold: run.bold ? true : undefined,
            underline: run.underline
              ? { type: UnderlineType.SINGLE }
              : undefined,
            shading: run.highlight
              ? { type: ShadingType.CLEAR, color: "auto", fill: run.highlight }
              : undefined,
          })
        );
      });
    }

    if (textRuns.length === 0) {
      textRuns.push(new TextRun({ text: " " }));
    }

    paragraphs.push(new Paragraph({ children: textRuns }));
  }

  return paragraphs;
}

/** Безопасный вызов устаревшего execCommand (в некоторых окружениях его нет). */
function execCommand(command: string, value?: string) {
  try {
    if (typeof document.execCommand !== "function") return false;
    return document.execCommand(command, false, value);
  } catch {
    return false;
  }
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/* ------------------- Числа: «двадцать один» -> 21 -------------------- */

/** Количественные числительные (без буквы ё — она нормализуется при поиске). */
const NUMBER_WORD_BASE: Record<string, number> = {
  ноль: 0,
  нуль: 0,
  один: 1,
  одна: 1,
  одно: 1,
  одну: 1,
  одного: 1,
  одной: 1,
  одному: 1,
  одним: 1,
  два: 2,
  две: 2,
  двух: 2,
  двум: 2,
  двумя: 2,
  три: 3,
  трех: 3,
  трем: 3,
  тремя: 3,
  четыре: 4,
  четырех: 4,
  четырем: 4,
  четырьмя: 4,
  пять: 5,
  пяти: 5,
  пятью: 5,
  шесть: 6,
  шести: 6,
  шестью: 6,
  семь: 7,
  семи: 7,
  семью: 7,
  восемь: 8,
  восьми: 8,
  восемью: 8,
  восьмью: 8,
  девять: 9,
  девяти: 9,
  девятью: 9,
  десять: 10,
  десяти: 10,
  десятью: 10,
  одиннадцать: 11,
  одиннадцати: 11,
  двенадцать: 12,
  двенадцати: 12,
  тринадцать: 13,
  тринадцати: 13,
  четырнадцать: 14,
  четырнадцати: 14,
  пятнадцать: 15,
  пятнадцати: 15,
  шестнадцать: 16,
  шестнадцати: 16,
  семнадцать: 17,
  семнадцати: 17,
  восемнадцать: 18,
  восемнадцати: 18,
  девятнадцать: 19,
  девятнадцати: 19,
  двадцать: 20,
  двадцати: 20,
  тридцать: 30,
  тридцати: 30,
  сорок: 40,
  сорока: 40,
  пятьдесят: 50,
  пятидесяти: 50,
  шестьдесят: 60,
  шестидесяти: 60,
  семьдесят: 70,
  семидесяти: 70,
  восемьдесят: 80,
  восьмидесяти: 80,
  девяносто: 90,
  девяноста: 90,
  сто: 100,
  ста: 100,
  двести: 200,
  двухсот: 200,
  триста: 300,
  трехсот: 300,
  четыреста: 400,
  четырехсот: 400,
  пятьсот: 500,
  пятисот: 500,
  шестьсот: 600,
  шестисот: 600,
  семьсот: 700,
  семисот: 700,
  восемьсот: 800,
  восьмисот: 800,
  девятьсот: 900,
  девятисот: 900,
  тысяча: 1000,
  тысячи: 1000,
  тысяч: 1000,
  тысяче: 1000,
  тысячу: 1000,
  тысячей: 1000,
  тысячам: 1000,
  тысячами: 1000,
  тысячах: 1000,
  миллион: 1000000,
  миллиона: 1000000,
  миллионов: 1000000,
  миллиону: 1000000,
  миллионом: 1000000,
  миллионе: 1000000,
  миллионы: 1000000,
  миллиард: 1000000000,
  миллиарда: 1000000000,
  миллиардов: 1000000000,
  миллиарду: 1000000000,
  миллиардом: 1000000000,
  миллиарде: 1000000000,
};

/** Основы порядковых числительных: первый, второго, двадцатый, сотый… */
const ORDINAL_STEMS: Record<string, number> = {
  перв: 1,
  втор: 2,
  трет: 3,
  четверт: 4,
  пят: 5,
  шест: 6,
  седьм: 7,
  восьм: 8,
  девят: 9,
  десят: 10,
  одиннадцат: 11,
  двенадцат: 12,
  тринадцат: 13,
  четырнадцат: 14,
  пятнадцат: 15,
  шестнадцат: 16,
  семнадцат: 17,
  восемнадцат: 18,
  девятнадцат: 19,
  двадцат: 20,
  тридцат: 30,
  сороков: 40,
  пятидесят: 50,
  шестидесят: 60,
  семидесят: 70,
  восьмидесят: 80,
  девяност: 90,
  сот: 100,
  двухсот: 200,
  трехсот: 300,
  четырехсот: 400,
  пятисот: 500,
  шестисот: 600,
  семисот: 700,
  восьмисот: 800,
  девятисот: 900,
  тысячн: 1000,
  миллионн: 1000000,
};

/** Только единственное число, чтобы «во-первых» и «в первых» не превращались в цифры. */
const ORDINAL_ENDINGS = [
  "ый",
  "ий",
  "ой",
  "ая",
  "яя",
  "ое",
  "ее",
  "ого",
  "его",
  "ому",
  "ему",
  "ом",
  "ем",
  "ую",
  "юю",
  "ей",
  "ью",
  "ья",
  "ье",
  "ьем",
  "ьего",
  "ьему",
  "ьей",
];

const NUMBER_WORDS: Record<string, number> = (() => {
  const map: Record<string, number> = { ...NUMBER_WORD_BASE };

  for (const [stem, value] of Object.entries(ORDINAL_STEMS)) {
    for (const ending of ORDINAL_ENDINGS) {
      const word = stem + ending;
      if (!(word in map)) map[word] = value;
    }
  }

  return map;
})();

const NUMBER_SCALES: Record<string, number> = {
  тысяча: 1000,
  тысячи: 1000,
  тысяч: 1000,
  тысяче: 1000,
  тысячу: 1000,
  тысячей: 1000,
  тысячам: 1000,
  тысячами: 1000,
  тысячах: 1000,
  миллион: 1000000,
  миллиона: 1000000,
  миллионов: 1000000,
  миллиону: 1000000,
  миллионом: 1000000,
  миллионе: 1000000,
  миллионы: 1000000,
  миллиард: 1000000000,
  миллиарда: 1000000000,
  миллиардов: 1000000000,
  миллиарду: 1000000000,
  миллиардом: 1000000000,
  миллиарде: 1000000000,
};

function normalizeRuWord(word: string) {
  return word.toLowerCase().replace(/ё/g, "е");
}

// Преобразование числительных в цифры
function convertRussianNumberWordsToDigits(value: string) {
  const tokens = [...value.matchAll(/[а-яё]+/gi)];

  if (!tokens.length) return value;

  const isNumberWord = (word: string) => word in NUMBER_WORDS;
  const isScale = (word: string) => word in NUMBER_SCALES;

  let result = "";
  let lastIndex = 0;
  let i = 0;

  while (i < tokens.length) {
    const current = tokens[i];
    const word = normalizeRuWord(current[0]);

    if (!isNumberWord(word) && !isScale(word)) {
      i++;
      continue;
    }

    let j = i;
    let group = 0;
    let total = 0;
    let end = current.index! + current[0].length;

    while (j < tokens.length) {
      const token = tokens[j];
      const tokenWord = normalizeRuWord(token[0]);

      if (
        j > i &&
        !/^[\s-]+$/.test(
          value.slice(
            tokens[j - 1].index! + tokens[j - 1][0].length,
            token.index!
          )
        )
      ) {
        break;
      }

      if (isScale(tokenWord)) {
        // «две тысячи» = 2 * 1000, а не 2 + 1000
        total += (group || 1) * NUMBER_SCALES[tokenWord];
        group = 0;
      } else if (isNumberWord(tokenWord)) {
        group += NUMBER_WORDS[tokenWord];
      } else {
        break;
      }

      end = token.index! + token[0].length;
      j++;
    }

    if (j === i) {
      i++;
      continue;
    }

    result += value.slice(lastIndex, current.index!);
    result += String(total + group);

    lastIndex = end;
    i = j;
  }

  return result + value.slice(lastIndex);
}

// Обработка голосовых команд
function formatSpeechCommands(value: string) {
  let result = convertRussianNumberWordsToDigits(value);

  const commands: [RegExp, string][] = [
    [/(?<![а-яё])точка с запятой(?![а-яё])/gi, ";"],
    [/(?<![а-яё])вопросительный знак(?![а-яё])/gi, "?"],
    [/(?<![а-яё])восклицательный знак(?![а-яё])/gi, "!"],
    [/(?<![а-яё])открыть кавычки(?![а-яё])/gi, "«"],
    [/(?<![а-яё])закрыть кавычки(?![а-яё])/gi, "»"],
    [/(?<![а-яё])открыть скобки(?![а-яё])/gi, "("],
    [/(?<![а-яё])открыть скобку(?![а-яё])/gi, "("],
    [/(?<![а-яё])открывающая скобка(?![а-яё])/gi, "("],
    [/(?<![а-яё])закрыть скобки(?![а-яё])/gi, ")"],
    [/(?<![а-яё])закрыть скобку(?![а-яё])/gi, ")"],
    [/(?<![а-яё])закрывающая скобка(?![а-яё])/gi, ")"],
    [/(?<![а-яё])новый абзац(?![а-яё])/gi, "\n\n"],
    [/(?<![а-яё])с новой строки(?![а-яё])/gi, "\n"],
    [/(?<![а-яё])новая строка(?![а-яё])/gi, "\n"],
    [/(?<![а-яё])многоточие(?![а-яё])/gi, "…"],
    [/(?<![а-яё])двоеточие(?![а-яё])/gi, ":"],
    [/(?<![а-яё])запятая(?![а-яё])/gi, ","],
    [/(?<![а-яё])тире(?![а-яё])/gi, "—"],
    [/(?<![а-яё])точка(?![а-яё])/gi, "."],
  ];

  for (const [command, symbol] of commands) {
    result = result.replace(command, symbol);
  }

  result = result.replace(/[ \t]+([,.;:!?])/g, "$1");
  result = result.replace(/([,;:!?])(?=[А-Яа-яЁёA-Za-z0-9])/g, "$1 ");
  result = result.replace(/[ \t]{2,}/g, " ");
  result = result.replace(/[ \t]*\n[ \t]*/g, "\n");
  result = result.replace(/^[ \t]+/gm, "");

  result = result.replace(
    /(^|[.!?]\s+|\n+)([а-яё])/g,
    (_, prefix, letter) => prefix + letter.toUpperCase()
  );

  // Не используем trim(), чтобы не потерять переносы строк
  return result.replace(/^[ \t]+|[ \t]+$/g, "");
}

/* ---------------------------- UI-элементы ---------------------------- */

function Divider() {
  return <span aria-hidden className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />;
}

function ToolButton({
  label,
  hint,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  hint?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={hint ?? label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-xl px-2.5 text-[12.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {children}
    </button>
  );
}

const GHOST_BUTTON =
  "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40";

export default function Home() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [activeDocumentId, setActiveDocumentId] = useState("");
  const [loaded, setLoaded] = useState(false);

  const [interim, setInterim] = useState("");
  const [mode, setMode] = useState<RecordingMode>("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [formatBackup, setFormatBackup] = useState<string | null>(null);
  const [formatMessage, setFormatMessage] = useState("");

  const [showCommandHints, setShowCommandHints] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [plainText, setPlainText] = useState("");
  const [isBoldActive, setIsBoldActive] = useState(false);
  const [isUnderlineActive, setIsUnderlineActive] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const documentsRef = useRef<DocumentItem[]>([]);
  const activeDocumentIdRef = useRef("");
  const shouldListenRef = useRef(false);
  const restartAttemptsRef = useRef(0);
  const processedIndexesRef = useRef<Set<number>>(new Set());
  const restartTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastRangeRef = useRef<Range | null>(null);

  const activeDocument = documents.find(
    (document) => document.id === activeDocumentId
  );

  const updateDocuments = (next: DocumentItem[]) => {
    documentsRef.current = next;
    setDocuments(next);
  };

  // Синхронизация состояния редактора
  const syncEditorToState = () => {
    const editor = editorRef.current;
    if (!editor) return;

    const html = editor.innerHTML;
    const plain = htmlToPlainText(html);
    const id = activeDocumentIdRef.current;

    setPlainText(plain);
    setCopied(false);

    updateDocuments(
      documentsRef.current.map((document) =>
        document.id === id
          ? { ...document, content: html, text: plain, updatedAt: Date.now() }
          : document
      )
    );
  };

  // Курсор в конец редактора
  const placeCaretAtEnd = () => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus({ preventScroll: true });

    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);

    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }

    lastRangeRef.current = range.cloneRange();
  };

  // Фокус с сохранением выделения
  const focusEditorPreserveSelection = () => {
    const editor = editorRef.current;
    if (!editor) return null;

    if (document.activeElement !== editor) {
      editor.focus({ preventScroll: true });

      const selection = window.getSelection();
      if (
        selection &&
        lastRangeRef.current &&
        editor.contains(lastRangeRef.current.commonAncestorContainer)
      ) {
        selection.removeAllRanges();
        selection.addRange(lastRangeRef.current.cloneRange());
      }
    }

    return editor;
  };

  // Вставка текста в позицию курсора / вместо выделения
  const insertTextAtSelection = (docId: string, value: string, addSpacing: boolean) => {
    if (!value) return;

    const editor = editorRef.current;
    if (!editor) return;
    if (activeDocumentIdRef.current !== docId) return;

    if (document.activeElement !== editor) {
      editor.focus({ preventScroll: true });
    }

    const selection = window.getSelection();

    let range: Range | null = null;

    if (selection && selection.rangeCount > 0) {
      const candidate = selection.getRangeAt(0);
      if (editor.contains(candidate.commonAncestorContainer)) {
        range = candidate.cloneRange();
      }
    }

    if (
      !range &&
      lastRangeRef.current &&
      editor.contains(lastRangeRef.current.commonAncestorContainer)
    ) {
      range = lastRangeRef.current.cloneRange();
    }

    if (!range) {
      range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
    }

    let insertion = value;

    if (addSpacing) {
      const beforeRange = document.createRange();
      beforeRange.selectNodeContents(editor);
      beforeRange.setEnd(range.startContainer, range.startOffset);
      const beforeText = beforeRange.toString();

      const afterRange = document.createRange();
      afterRange.selectNodeContents(editor);
      afterRange.setStart(range.endContainer, range.endOffset);
      const afterText = afterRange.toString();

      const needsSpaceBefore =
        beforeText.length > 0 && !/\s$/.test(beforeText) && !/^\n/.test(value);

      const needsSpaceAfter =
        afterText.length > 0 &&
        !/^[\s.,!?;:…»)\]}]/.test(afterText) &&
        !/\n$/.test(value);

      insertion =
        (needsSpaceBefore ? " " : "") + value + (needsSpaceAfter ? " " : "");
    }

    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }

    // Родная вставка сохраняет историю отмены (Ctrl+Z) и корректно двигает курсор
    const inserted = execCommand("insertText", insertion);

    if (!inserted) {
      range.deleteContents();

      const textNode = document.createTextNode(insertion);
      range.insertNode(textNode);

      const caretRange = document.createRange();
      caretRange.setStartAfter(textNode);
      caretRange.collapse(true);

      if (selection) {
        selection.removeAllRanges();
        selection.addRange(caretRange);
      }

      lastRangeRef.current = caretRange.cloneRange();
    } else if (selection && selection.rangeCount > 0) {
      lastRangeRef.current = selection.getRangeAt(0).cloneRange();
    }

    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Ввод в редакторе
  const handleEditorInput = () => {
    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Слежение за выделением внутри редактора
  useEffect(() => {
    const handleSelectionChange = () => {
      const editor = editorRef.current;
      if (!editor) return;

      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      if (editor.contains(range.commonAncestorContainer)) {
        lastRangeRef.current = range.cloneRange();

        try {
          setIsBoldActive(document.queryCommandState("bold"));
          setIsUnderlineActive(document.queryCommandState("underline"));
        } catch {
          // ignore
        }
      }
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    return () =>
      document.removeEventListener("selectionchange", handleSelectionChange);
  }, []);

  // Загрузка документов (со миграцией старых плоских текстов в HTML)
  useEffect(() => {
    try {
      const savedDocuments = localStorage.getItem(STORAGE_KEY);
      const savedActiveId = localStorage.getItem(ACTIVE_DOCUMENT_KEY);

      let parsedDocuments: DocumentItem[] = [];

      if (savedDocuments) {
        const parsed = JSON.parse(savedDocuments);

        if (Array.isArray(parsed)) {
          parsedDocuments = (parsed as StoredDocument[])
            .filter(
              (item) =>
                item && typeof item.id === "string" && typeof item.title === "string"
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

      documentsRef.current = parsedDocuments;
      activeDocumentIdRef.current = selectedId;

      setDocuments(parsedDocuments);
      setActiveDocumentId(selectedId);
    } catch {
      const firstDocument = createDocument();

      documentsRef.current = [firstDocument];
      activeDocumentIdRef.current = firstDocument.id;

      setDocuments([firstDocument]);
      setActiveDocumentId(firstDocument.id);
    }

    setLoaded(true);
  }, []);

  // Установка содержимого редактора при загрузке / смене документа
  useEffect(() => {
    if (!loaded) return;

    const editor = editorRef.current;
    if (!editor) return;

    const doc = documentsRef.current.find(
      (document) => document.id === activeDocumentIdRef.current
    );

    const html = doc?.content ?? "";

    editor.innerHTML = html;
    setPlainText(doc?.text ?? "");
    setInterim("");
    lastRangeRef.current = null;
    setFormatBackup(null);
    setFormatMessage("");
  }, [activeDocumentId, loaded]);

  // Автосохранение (с задержкой, чтобы не писать в localStorage на каждый символ)
  useEffect(() => {
    if (!loaded) return;

    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
        localStorage.setItem(ACTIVE_DOCUMENT_KEY, activeDocumentId);
      } catch {
        setError("Не удалось сохранить документы в браузере.");
      }
    }, SAVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [documents, activeDocumentId, loaded]);

  // Досохранить при уходе со страницы
  useEffect(() => {
    const flush = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(documentsRef.current));
        localStorage.setItem(ACTIVE_DOCUMENT_KEY, activeDocumentIdRef.current);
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

  // Очистка при закрытии
  useEffect(() => {
    return () => {
      shouldListenRef.current = false;

      recognitionRef.current?.abort();
      recognitionRef.current = null;

      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }

      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Закрытие модалки/сайдбара по Escape
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      if (showCommandHints) {
        setShowCommandHints(false);
      } else if (isSidebarOpen) {
        setIsSidebarOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCommandHints, isSidebarOpen]);

  // Запуск распознавания
  const launchRecognition = () => {
    if (!shouldListenRef.current || recognitionRef.current) return;

    const speechWindow = window as SpeechWindow;

    const SpeechRecognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      shouldListenRef.current = false;
      setMode("idle");
      setError(
        "Ваш браузер не поддерживает голосовой ввод. Попробуйте Google Chrome."
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();

      recognition.lang = "ru-RU";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      processedIndexesRef.current = new Set();

      const recordingDocumentId = activeDocumentIdRef.current;

      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return;
        if (activeDocumentIdRef.current !== recordingDocumentId) return;

        // Любой результат (даже промежуточный) — значит связь жива
        restartAttemptsRef.current = 0;

        let interimText = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;

          if (result.isFinal) {
            if (!processedIndexesRef.current.has(i)) {
              processedIndexesRef.current.add(i);

              const formatted = formatSpeechCommands(transcript);

              if (formatted) {
                insertTextAtSelection(recordingDocumentId, formatted, true);
              }
            }
          } else {
            interimText += transcript;
          }
        }

        setInterim(interimText);
      };

      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return;

        if (event.error === "not-allowed") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Разрешите доступ к микрофону в настройках браузера.");
        } else if (event.error === "audio-capture") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Микрофон не найден или занят другой программой.");
        } else if (event.error === "service-not-allowed") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Служба распознавания недоступна.");
        } else if (event.error === "network") {
          setError("Проблема с сетью. Проверьте подключение.");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          setError(`Ошибка распознавания: ${event.error}`);
        }
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;

        recognitionRef.current = null;
        setInterim("");

        if (!shouldListenRef.current) return;

        restartAttemptsRef.current += 1;

        if (restartAttemptsRef.current > MAX_RESTART_ATTEMPTS) {
          shouldListenRef.current = false;
          setMode("idle");
          setError(
            "Распознавание прервалось. Нажмите «Начать диктовку» ещё раз."
          );
          return;
        }

        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          launchRecognition();
        }, RESTART_DELAY_MS);
      };

      recognitionRef.current = recognition;
      recognition.start();

      setMode("listening");
      setError("");
    } catch {
      recognitionRef.current = null;
      shouldListenRef.current = false;
      setMode("idle");
      setError("Не удалось запустить микрофон. Попробуйте ещё раз.");
    }
  };

  const startRecording = () => {
    if (!activeDocument) return;

    setError("");
    setCopied(false);
    setInterim("");

    shouldListenRef.current = true;
    restartAttemptsRef.current = 0;

    launchRecognition();
  };

  const pauseRecording = () => {
    shouldListenRef.current = false;

    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    setMode("paused");
    setInterim("");

    recognitionRef.current?.stop();
  };

  const resumeRecording = () => {
    startRecording();
  };

  const finishRecording = () => {
    shouldListenRef.current = false;

    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    setMode("idle");
    setInterim("");

    recognitionRef.current?.stop();
  };

  // Создание документа
  const addDocument = () => {
    finishRecording();

    const newDocument = createDocument();
    const next = [newDocument, ...documentsRef.current];

    updateDocuments(next);
    activeDocumentIdRef.current = newDocument.id;
    setActiveDocumentId(newDocument.id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
    setIsSidebarOpen(false);
  };

  // Переключение документа
  const selectDocument = (id: string) => {
    if (id === activeDocumentIdRef.current) {
      setIsSidebarOpen(false);
      return;
    }

    finishRecording();

    activeDocumentIdRef.current = id;
    setActiveDocumentId(id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
    setIsSidebarOpen(false);
  };

  const startRename = (document: DocumentItem) => {
    setEditingDocumentId(document.id);
    setRenameValue(document.title);
  };

  const saveRename = (id: string) => {
    const newTitle = renameValue.trim();

    if (!newTitle) {
      setError("Название документа не может быть пустым.");
      return;
    }

    updateDocuments(
      documentsRef.current.map((document) =>
        document.id === id
          ? { ...document, title: newTitle, updatedAt: Date.now() }
          : document
      )
    );

    setEditingDocumentId(null);
    setRenameValue("");
    setError("");
  };

  const cancelRename = () => {
    setEditingDocumentId(null);
    setRenameValue("");
  };

  // Удаление документа
  const deleteDocument = (document: DocumentItem) => {
    const confirmed = window.confirm(
      `Удалить документ «${document.title}»? Это действие нельзя отменить.`
    );

    if (!confirmed) return;

    if (document.id === activeDocumentIdRef.current) {
      finishRecording();
    }

    const remaining = documentsRef.current.filter(
      (item) => item.id !== document.id
    );

    if (remaining.length === 0) {
      remaining.push(createDocument());
    }

    const nextActive =
      remaining.find((item) => item.id === activeDocumentIdRef.current) ??
      remaining[0];

    updateDocuments(remaining);
    activeDocumentIdRef.current = nextActive.id;
    setActiveDocumentId(nextActive.id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Вставка символа в место курсора
  const insertAtCursor = (value: string) => {
    insertTextAtSelection(activeDocumentIdRef.current, value, false);
  };

  // Проверка выделения для форматирования
  const ensureSelectionRange = (): Range | null => {
    const editor = focusEditorPreserveSelection();
    if (!editor) return null;

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      setFormatMessage("Сначала выделите текст.");
      return null;
    }

    const range = selection.getRangeAt(0);

    if (!editor.contains(range.commonAncestorContainer)) {
      setFormatMessage("Сначала выделите текст в редакторе.");
      return null;
    }

    if (range.collapsed) {
      setFormatMessage("Сначала выделите нужный фрагмент текста.");
      return null;
    }

    return range;
  };

  // Команда форматирования (жирный / подчёркивание)
  const runFormatCommand = (command: "bold" | "underline") => {
    const range = ensureSelectionRange();
    if (!range) return;

    execCommand("styleWithCSS", "true");
    execCommand(command);

    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Выделение цветом (повторное нажатие тем же цветом снимает выделение)
  const applyHighlight = (hex: string) => {
    const range = ensureSelectionRange();
    if (!range) return;

    const editor = editorRef.current;
    if (!editor) return;

    const target = hexToRgb(hex);

    if (removeHighlightFromRange(range, editor, target)) {
      syncEditorToState();
      setFormatBackup(null);
      setFormatMessage("");
      return;
    }

    execCommand("styleWithCSS", "true");

    const applied = execCommand("hiliteColor", hex);

    if (!applied) {
      wrapRangeWithBackground(range, hex);
    }

    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("");
  };

  // Форматирование всего текста с сохранением оформления
  const formatCurrentText = () => {
    const editor = editorRef.current;
    if (!editor) return;

    const html = editor.innerHTML;
    if (!htmlToPlainText(html).trim()) return;

    const formatted = formatHtmlTextPreservingMarkup(html);

    if (formatted === html) {
      setFormatMessage("Текст уже выглядит аккуратно.");
      return;
    }

    setFormatBackup(html);
    editor.innerHTML = formatted;
    syncEditorToState();
    placeCaretAtEnd();
    setFormatMessage("Текст отформатирован.");
  };

  // Отмена форматирования
  const undoFormatting = () => {
    if (formatBackup === null) return;

    const editor = editorRef.current;
    if (!editor) return;

    editor.innerHTML = formatBackup;
    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("Предыдущее форматирование отменено.");
    placeCaretAtEnd();
  };

  // Копирование
  const copyText = async () => {
    if (!plainText.trim()) return;

    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);

      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }

      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setError("Не удалось скопировать текст.");
    }
  };

  // Очистка текста
  const clearText = () => {
    const editor = editorRef.current;
    if (!editor) return;
    if (!htmlToPlainText(editor.innerHTML).trim()) return;

    const confirmed = window.confirm("Очистить текст этого документа?");
    if (!confirmed) return;

    editor.innerHTML = "";
    syncEditorToState();
    setInterim("");
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
    placeCaretAtEnd();
  };

  // Скачивание TXT
  const downloadText = () => {
    if (!activeDocument || !plainText.trim()) return;

    const blob = new Blob([plainText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    triggerDownload(url, `${safeFileName(activeDocument.title)}.txt`);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Экспорт Word (сохраняет жирный, подчёркивание и цветной маркер)
  const downloadWord = async () => {
    if (!activeDocument) return;

    const editor = editorRef.current;
    const html = editor ? editor.innerHTML : activeDocument.content;

    if (!htmlToPlainText(html).trim()) return;

    try {
      setError("");

      const paragraphs = htmlToDocxParagraphs(html);

      const wordDocument = new Document({
        sections: [{ properties: {}, children: paragraphs }],
      });

      const blob = await Packer.toBlob(wordDocument);
      const url = URL.createObjectURL(blob);

      triggerDownload(url, `${safeFileName(activeDocument.title)}.docx`);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Word export error:", error);
      setError("Не удалось создать файл Word.");
    }
  };

  // Экспорт PDF
  const downloadPdf = async () => {
    if (!activeDocument) return;

    const editor = editorRef.current;
    const htmlContent = editor ? editor.innerHTML : activeDocument.content;

    if (!htmlToPlainText(htmlContent).trim()) return;

    let container: HTMLDivElement | null = null;

    try {
      setError("");

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const module = await import("html2pdf.js");
      const html2pdfFactory = ((module as unknown as { default?: unknown })
        .default || module) as () => {
        set: (options: Record<string, unknown>) => {
          from: (element: HTMLElement) => {
            save: () => Promise<void> | void;
          };
        };
      };

      container = document.createElement("div");

      container.style.width = "794px";
      container.style.padding = "48px";
      container.style.backgroundColor = "#ffffff";
      container.style.color = "#222222";
      container.style.fontFamily = "Arial, sans-serif";
      container.style.fontSize = "16px";
      container.style.lineHeight = "1.6";
      container.style.boxSizing = "border-box";
      container.style.position = "fixed";
      container.style.left = "0";
      container.style.top = "0";
      container.style.zIndex = "-1";
      container.style.pointerEvents = "none";

      container.innerHTML = `
        <style>
          .voice-pdf-body div,
          .voice-pdf-body p {
            margin: 0 0 8px 0;
            white-space: pre-wrap;
            overflow-wrap: break-word;
          }
          .voice-pdf-body span {
            white-space: pre-wrap;
          }
        </style>
        <h1 style="
          font-size: 26px;
          margin: 0 0 28px;
          font-weight: 700;
          color: #111827;
        ">
          ${escapeHtml(activeDocument.title)}
        </h1>
        <div class="voice-pdf-body">${htmlContent}</div>
      `;

      document.body.appendChild(container);

      await html2pdfFactory()
        .set({
          margin: [15, 15, 15, 15],
          filename: `${safeFileName(activeDocument.title)}.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            logging: false,
            scrollX: 0,
            scrollY: 0,
          },
          jsPDF: {
            unit: "mm",
            format: "a4",
            orientation: "portrait",
          },
          pagebreak: { mode: ["css", "legacy"] },
        })
        .from(container)
        .save();
    } catch (error) {
      console.error("PDF export error:", error);
      setError("Не удалось создать PDF. Попробуйте ещё раз.");
    } finally {
      if (container && container.parentNode) {
        container.parentNode.removeChild(container);
      }
    }
  };

  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;

  if (!loaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f5f6fb] text-sm text-slate-500">
        <div className="flex items-center gap-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-500" />
          Загружаем документы...
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen bg-[#f5f6fb] text-slate-900">
      {/* Мягкое свечение сверху */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(70%_100%_at_50%_0%,rgba(99,102,241,0.10),transparent_70%)]"
      />

      {/* Шапка */}
      <header className="sticky top-0 z-20 border-b border-slate-900/[0.06] bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <rect x="9" y="2" width="6" height="13" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
              </svg>
            </div>

            <div>
              <h1 className="text-[15px] font-semibold tracking-tight text-slate-900">
                Voice <span className="text-indigo-600">Pro</span>
              </h1>
              <p className="text-[11px] text-slate-500">
                Голосовой ввод и редактор
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-100 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Автосохранение включено
            </span>

            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-[12px] font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700"
            >
              <span className="text-base leading-none">▤</span>
              Мои документы
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                {documents.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Рабочая область */}
      <section className="relative mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div className="mb-5">
          <h2 className="text-[22px] font-semibold tracking-tight text-slate-900">
            Рабочее пространство
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">
            Диктуйте, оформляйте и сохраняйте тексты — всё остаётся в браузере.
          </p>
        </div>

        {/* Редактор */}
        <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_24px_60px_-32px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.06]">
          {/* Заголовок редактора и запись */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8 sm:py-5">
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold text-slate-900">
                {activeDocument?.title}
              </h3>
              <p className="mt-1 text-[11px] text-slate-400">
                {activeDocument
                  ? `Изменено: ${formatDate(activeDocument.updatedAt)}`
                  : "Выберите документ"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {mode === "idle" && (
                <button
                  type="button"
                  onClick={startRecording}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-indigo-700 active:scale-[0.99]"
                >
                  <span aria-hidden>🎙</span>
                  Начать диктовку
                </button>
              )}

              {mode === "listening" && (
                <button
                  type="button"
                  onClick={pauseRecording}
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-amber-600"
                >
                  <span aria-hidden>Ⅱ</span>
                  Пауза
                </button>
              )}

              {mode === "paused" && (
                <button
                  type="button"
                  onClick={resumeRecording}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:to-indigo-700"
                >
                  <span aria-hidden>▶</span>
                  Продолжить
                </button>
              )}

              {mode !== "idle" && (
                <button
                  type="button"
                  onClick={finishRecording}
                  className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-[12px] font-medium text-slate-600 transition hover:border-rose-200 hover:text-rose-600"
                >
                  Завершить
                </button>
              )}
            </div>
          </div>

          {/* Статус записи */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-900/[0.05] bg-slate-50/70 px-5 py-2.5 text-[11px] sm:px-8">
            <span
              className={`inline-flex items-center gap-2 ${
                mode === "listening"
                  ? "font-medium text-emerald-700"
                  : mode === "paused"
                  ? "font-medium text-amber-700"
                  : "text-slate-400"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === "listening"
                    ? "animate-pulse bg-emerald-500"
                    : mode === "paused"
                    ? "bg-amber-400"
                    : "bg-slate-300"
                }`}
              />
              {mode === "listening"
                ? "Идёт запись. Говорите в микрофон..."
                : mode === "paused"
                ? "Запись приостановлена. Текст сохранён."
                : "Готов к работе. Можно печатать или диктовать."}
            </span>

            <span className="text-slate-400">
              {wordCount} слов · {plainText.length} символов
            </span>
          </div>

          {/* Панель оформления и знаков */}
          <div
            role="toolbar"
            aria-label="Оформление текста и знаки препинания"
            className="flex flex-wrap items-center gap-1 px-4 py-2 sm:px-6"
          >
            <span className="mr-1 hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 lg:inline">
              Формат
            </span>

            <ToolButton
              label="Жирный"
              hint="Жирный текст (Ctrl+B)"
              active={isBoldActive}
              onClick={() => runFormatCommand("bold")}
            >
              <span className="text-[14px] font-bold">Ж</span>
              <span className="hidden xl:inline">Жирный</span>
            </ToolButton>

            <ToolButton
              label="Подчеркнуть"
              hint="Подчеркнуть выделенный фрагмент (Ctrl+U)"
              active={isUnderlineActive}
              onClick={() => runFormatCommand("underline")}
            >
              <span className="text-[14px] font-semibold underline decoration-2 underline-offset-2">
                Ч
              </span>
              <span className="hidden xl:inline">Подчеркнуть</span>
            </ToolButton>

            <Divider />

            <span className="hidden text-[11px] text-slate-400 sm:inline">Маркер</span>

            {HIGHLIGHT_COLORS.map((item) => (
              <button
                key={item.key}
                type="button"
                title={`Выделить цветом: ${item.label}`}
                aria-label={`Выделить цветом: ${item.label}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyHighlight(item.color)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors hover:bg-slate-100"
              >
                <span
                  className="h-4 w-4 rounded-md ring-1 ring-slate-900/10"
                  style={{ backgroundColor: item.color }}
                />
              </button>
            ))}

            <Divider />

            <span className="mr-1 hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 lg:inline">
              Знаки
            </span>

            {SYMBOLS.map((symbol) => (
              <button
                key={symbol.label}
                type="button"
                title={
                  symbol.command
                    ? `Вставить ${symbol.label} (голосом: «${symbol.command}»)`
                    : `Вставить ${symbol.label}`
                }
                onClick={() => insertAtCursor(symbol.value)}
                className="h-8 min-w-8 rounded-lg border border-slate-200 bg-white px-2 text-[12px] font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {symbol.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => insertAtCursor("\n")}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50"
            >
              ↵ Строка
            </button>

            <button
              type="button"
              onClick={() => insertAtCursor("\n\n")}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50"
            >
              Абзац
            </button>

            <button
              type="button"
              onClick={() => setShowCommandHints(true)}
              title="Какие команды произносить для знаков"
              className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                ?
              </span>
              Команды
            </button>
          </div>

          {/* Редактор (WYSIWYG) */}
          <div className="px-5 pb-2 pt-4 sm:px-8 sm:pt-6">
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              spellCheck
              data-placeholder="Начните печатать или нажмите «Начать диктовку»..."
              onInput={handleEditorInput}
              className="voice-editor min-h-[46vh] max-h-[62vh] w-full overflow-y-auto whitespace-pre-wrap break-words text-[16px] leading-[1.85] text-slate-800 outline-none sm:text-[17px]"
            />

            {interim && (
              <p
                className="mt-3 flex items-center gap-2 text-[13px] text-indigo-500"
                aria-live="polite"
              >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500" />
                {interim}
              </p>
            )}
          </div>

          {/* Текстовое форматирование */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-900/[0.05] px-5 py-3 sm:px-8">
            <button
              type="button"
              onClick={formatCurrentText}
              disabled={!plainText.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-3.5 py-2 text-[12px] font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ✨ Форматировать
            </button>

            <button
              type="button"
              onClick={undoFormatting}
              disabled={formatBackup === null}
              className={GHOST_BUTTON}
            >
              ↶ Отменить форматирование
            </button>

            {formatMessage && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-700">
                {formatMessage}
              </span>
            )}
          </div>

          {/* Ошибки */}
          {error && (
            <div
              className="mx-5 mb-3 rounded-2xl bg-rose-50 px-4 py-2.5 text-[12px] text-rose-600 ring-1 ring-rose-100 sm:mx-8"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* Экспорт и действия */}
          <div className="border-t border-slate-900/[0.05] bg-slate-50/70 px-5 py-3.5 sm:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyText}
                disabled={!plainText.trim()}
                className={GHOST_BUTTON}
              >
                {copied ? "✓ Скопировано" : "Копировать"}
              </button>

              <button
                type="button"
                onClick={downloadText}
                disabled={!plainText.trim()}
                className={GHOST_BUTTON}
              >
                ↓ TXT
              </button>

              <button
                type="button"
                onClick={downloadWord}
                disabled={!plainText.trim()}
                className={GHOST_BUTTON}
              >
                ↓ Word
              </button>

              <button
                type="button"
                onClick={downloadPdf}
                disabled={!plainText.trim()}
                className={GHOST_BUTTON}
              >
                ↓ PDF
              </button>

              <button
                type="button"
                onClick={clearText}
                disabled={!plainText}
                className="ml-auto inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] font-medium text-slate-500 transition hover:border-rose-200 hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Очистить
              </button>
            </div>
          </div>
        </div>

        <footer className="mt-6 text-center text-[10px] text-slate-400">
          Voice Pro © 2026 · Тексты хранятся локально в вашем браузере
        </footer>
      </section>

      {/* Фон под выдвижной панелью документов */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[2px]"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Выдвижная панель документов */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[340px] max-w-[88vw] flex-col border-r border-slate-200/70 bg-white shadow-[0_24px_80px_-24px_rgba(15,23,42,0.45)] transition-transform duration-300 ease-out ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
        aria-label="Мои документы"
        aria-hidden={!isSidebarOpen}
        inert={!isSidebarOpen}
      >
        <div className="flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2">
            <h3 className="text-[14px] font-semibold text-slate-900">
              Мои документы
            </h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
              {documents.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Закрыть список документов"
          >
            ×
          </button>
        </div>

        <div className="px-5 pb-4">
          <button
            type="button"
            onClick={addDocument}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-3 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:to-indigo-700"
          >
            <span className="text-lg leading-none">+</span>
            Создать документ
          </button>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-4">
          {documents
            .slice()
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((document) => {
              const isActive = document.id === activeDocumentId;
              const isEditing = editingDocumentId === document.id;
              const preview = document.text.slice(0, 45);

              return (
                <div
                  key={document.id}
                  className={`rounded-2xl p-3 transition ${
                    isActive
                      ? "bg-indigo-50 ring-1 ring-indigo-100"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => selectDocument(document.id)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      <span
                        className={`mt-0.5 text-base ${
                          isActive ? "text-indigo-600" : "text-slate-400"
                        }`}
                      >
                        ▤
                      </span>

                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-[12.5px] font-semibold ${
                            isActive ? "text-indigo-700" : "text-slate-700"
                          }`}
                        >
                          {document.title}
                        </span>

                        <span className="mt-1 block text-[10px] text-slate-400">
                          {formatDate(document.updatedAt)}
                        </span>

                        <span className="mt-1 block truncate text-[11px] text-slate-400">
                          {preview || "Пустой документ"}
                        </span>
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        title="Переименовать"
                        aria-label={`Переименовать ${document.title}`}
                        onClick={() => startRename(document)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-indigo-600"
                      >
                        ✎
                      </button>

                      <button
                        type="button"
                        title="Удалить"
                        aria-label={`Удалить ${document.title}`}
                        onClick={() => deleteDocument(document)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-rose-500"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="mt-3 space-y-2">
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(event) => setRenameValue(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") saveRename(document.id);
                          if (event.key === "Escape") cancelRename();
                        }}
                        placeholder="Название документа"
                        className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-[12px] outline-none focus:border-indigo-400"
                      />

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveRename(document.id)}
                          className="flex-1 rounded-xl bg-indigo-600 px-2 py-2 text-[12px] font-semibold text-white transition hover:bg-indigo-700"
                        >
                          Сохранить
                        </button>

                        <button
                          type="button"
                          onClick={cancelRename}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] text-slate-600 transition hover:bg-slate-50"
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
        </div>

        <div className="border-t border-slate-100 px-5 py-3 text-[10px] leading-4 text-slate-400">
          Документы хранятся в браузере на этом устройстве.
        </div>
      </aside>

      {/* Модалка голосовых команд */}
      {showCommandHints && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={() => setShowCommandHints(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Голосовые команды для знаков препинания"
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-5 py-4">
              <div>
                <h3 className="text-[14px] font-semibold text-slate-900">
                  Голосовые команды
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Произнесите фразу во время диктовки — знак появится в тексте.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCommandHints(false)}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Закрыть"
              >
                ×
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto px-5 pb-5">
              <div className="grid gap-2 sm:grid-cols-2">
                {SPEECH_COMMAND_HINTS.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-start gap-3 rounded-2xl bg-slate-50 px-3 py-2.5"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-base font-semibold text-slate-700 shadow-sm ring-1 ring-slate-900/5">
                      {item.symbol}
                    </span>

                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-slate-800">
                        {item.name}
                      </p>

                      <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                        {item.commands.map((c) => `«${c}»`).join(" или ")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-4 rounded-2xl bg-indigo-50 px-4 py-3 text-[11px] leading-4 text-indigo-700">
                Команды работают в режиме диктовки. После произнесения фразы она
                заменяется на соответствующий знак, а пробелы вокруг него
                расставляются автоматически. Числа можно диктовать словами —
                «двадцать один» превратится в 21.
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
