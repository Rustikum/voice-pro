import { BLOCK_TAGS } from "./htmlText";
import { isProperNoun } from "./properNouns";

const NEUTRAL_CHARS = new Set([
  " ", "\t", "«", "»", '"', "'", "(", ")", "[", "]", "—", "-",
]);

/**
 * Нормализует регистр в обычном тексте (без HTML):
 * - заглавная в начале фрагмента (если atSentenceStart) и после . ! ? … \n
 * - имена собственные из словаря всегда с заглавной
 * - «Я» всегда заглавная
 * - аббревиатуры (2–5 заглавных) сохраняются
 * - всё остальное — строчными
 */
export function normalizePlainTextCapitalization(
  text: string,
  atSentenceStart = true
): string {
  let result = "";
  let capitalizeNext = atSentenceStart;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    if (/[а-яёa-z]/i.test(ch)) {
      let j = i;
      while (j < text.length && /[а-яёa-z]/i.test(text[j])) j++;

      const rawWord = text.slice(i, j);
      const lower = rawWord.toLowerCase();
      const isAllCaps =
        rawWord.length >= 2 &&
        rawWord.length <= 5 &&
        rawWord === rawWord.toUpperCase() &&
        /[А-ЯЁA-Z]/.test(rawWord);

      let outWord: string;

      if (lower === "я") {
        outWord = "Я";
      } else if (isAllCaps) {
        outWord = rawWord;
      } else if (capitalizeNext) {
        outWord = lower.charAt(0).toUpperCase() + lower.slice(1);
      } else if (isProperNoun(lower)) {
        outWord = lower.charAt(0).toUpperCase() + lower.slice(1);
      } else {
        outWord = lower;
      }

      capitalizeNext = false;
      result += outWord;
      i = j;
      continue;
    }

    result += ch;

    if (/[.!?…]/.test(ch)) {
      capitalizeNext = true;
    } else if (ch === "\n") {
      capitalizeNext = true;
    } else if (!NEUTRAL_CHARS.has(ch)) {
      capitalizeNext = false;
    }

    i++;
  }

  return result;
}

export function formatHtmlTextPreservingMarkup(html: string): string {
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
    value = value.replace(/([,;:!?])(?=[^\s\d])/g, "$1 ");
    value = value.replace(/([.!?])(?=[А-Яа-яЁёA-Za-z])/g, "$1 ");

    node.nodeValue = value;
  }

  const state = { capitalizeNext: true };
  const neutralChars = new Set([
    " ", "\t", "\n", "«", "»", '"', "'", "(", ")", "[", "]", "—", "-", "…",
  ]);

  const processTextNode = (text: string) => {
    let result = "";
    let i = 0;

    while (i < text.length) {
      const ch = text[i];

      if (/[а-яёa-z]/i.test(ch)) {
        let j = i;
        while (j < text.length && /[а-яёa-z]/i.test(text[j])) j++;

        const rawWord = text.slice(i, j);
        const lower = rawWord.toLowerCase();
        const isAllCaps =
          rawWord.length >= 2 &&
          rawWord.length <= 5 &&
          rawWord === rawWord.toUpperCase() &&
          /[А-ЯЁA-Z]/.test(rawWord);

        let outWord: string;

        if (lower === "я") {
          outWord = "Я";
        } else if (isAllCaps) {
          outWord = rawWord;
        } else if (state.capitalizeNext) {
          outWord = lower.charAt(0).toUpperCase() + lower.slice(1);
        } else if (isProperNoun(lower)) {
          outWord = lower.charAt(0).toUpperCase() + lower.slice(1);
        } else {
          outWord = lower;
        }

        state.capitalizeNext = false;
        result += outWord;
        i = j;
        continue;
      }

      result += ch;

      if (/[.!?…]/.test(ch)) {
        state.capitalizeNext = true;
      } else if (!neutralChars.has(ch)) {
        state.capitalizeNext = false;
      }

      i++;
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