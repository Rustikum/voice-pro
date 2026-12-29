import { escapeHtml } from "@/lib/text/htmlText";
import { safeFileName } from "./model";

export async function exportPdf(htmlContent: string, title: string) {
  if (!htmlContent.trim()) return;

  let overlay: HTMLDivElement | null = null;

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const html2canvasModule = await import("html2canvas");
    const html2canvas =
      (html2canvasModule as unknown as { default?: unknown }).default ||
      html2canvasModule;

    const jsPDFModule = await import("jspdf");
    const jsPDF =
      (jsPDFModule as unknown as { jsPDF?: unknown }).jsPDF ||
      (jsPDFModule as unknown as { default?: unknown }).default ||
      jsPDFModule;

    overlay = document.createElement("div");
    overlay.style.position = "fixed";
    overlay.style.inset = "0";
    overlay.style.zIndex = "99999";
    overlay.style.backgroundColor = "rgba(15, 23, 42, 0.45)";
    overlay.style.display = "flex";
    overlay.style.flexDirection = "column";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "flex-start";
    overlay.style.gap = "12px";
    overlay.style.padding = "24px 16px";
    overlay.style.overflow = "auto";

    const caption = document.createElement("div");
    caption.textContent = "Формируем PDF…";
    caption.style.position = "sticky";
    caption.style.top = "0";
    caption.style.color = "#ffffff";
    caption.style.fontSize = "13px";
    caption.style.fontFamily = "Arial, sans-serif";
    caption.style.padding = "6px 12px";
    caption.style.borderRadius = "999px";
    caption.style.backgroundColor = "rgba(15, 23, 42, 0.65)";
    overlay.appendChild(caption);

    const container = document.createElement("div");
    container.style.width = "794px";
    container.style.maxWidth = "100%";
    container.style.padding = "48px";
    container.style.backgroundColor = "#ffffff";
    container.style.color = "#222222";
    container.style.fontFamily = "Arial, sans-serif";
    container.style.fontSize = "16px";
    container.style.lineHeight = "1.6";
    container.style.boxSizing = "border-box";
    container.style.flex = "0 0 auto";
    container.style.boxShadow = "0 24px 60px -24px rgba(15,23,42,0.45)";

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
        ${escapeHtml(title)}
      </h1>
      <div class="voice-pdf-body">${htmlContent}</div>
    `;

    overlay.appendChild(container);
    document.body.appendChild(overlay);

    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

    const canvas = await (html2canvas as (
      el: HTMLElement,
      opts: Record<string, unknown>
    ) => Promise<HTMLCanvasElement>)(container, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
    });

    const pdfInstance = new (jsPDF as new (opts: Record<string, unknown>) => {
      internal: {
        pageSize: { getWidth: () => number; getHeight: () => number };
      };
      addImage: (
        data: string,
        format: string,
        x: number,
        y: number,
        w: number,
        h: number
      ) => void;
      addPage: () => void;
      save: (name: string) => void;
    })({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = pdfInstance.internal.pageSize.getWidth();
    const pageHeight = pdfInstance.internal.pageSize.getHeight();

    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    const imageData = canvas.toDataURL("image/jpeg", 0.95);

    let heightLeft = imgHeight;
    let position = 0;

    pdfInstance.addImage(imageData, "JPEG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position -= pageHeight;
      pdfInstance.addPage();
      pdfInstance.addImage(imageData, "JPEG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdfInstance.save(`${safeFileName(title)}.pdf`);
  } finally {
    overlay?.remove();
  }
}