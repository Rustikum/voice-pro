export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function looksLikeHtml(value: string) {
  return /<\/?[a-z][\w-]*(\s[^>]*)?\/?>/i.test(value);
}

export function plainTextToHtml(value: string) {
  const normalized = value.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) return "";

  return normalized
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export const BLOCK_TAGS =
  /^(P|DIV|LI|H1|H2|H3|H4|H5|H6|BLOCKQUOTE)$/;

export function htmlToPlainText(html: string): string {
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