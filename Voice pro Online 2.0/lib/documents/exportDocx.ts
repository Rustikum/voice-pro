import {
  Document,
  Packer,
  Paragraph,
  ShadingType,
  TextRun,
  UnderlineType,
} from "docx";
import { cssColorToHex } from "@/lib/text/colors";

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

export function htmlToDocxParagraphs(html: string): Paragraph[] {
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

export async function createDocxBlob(html: string): Promise<Blob> {
  const paragraphs = htmlToDocxParagraphs(html);

  const wordDocument = new Document({
    sections: [{ properties: {}, children: paragraphs }],
  });

  return Packer.toBlob(wordDocument);
}