import { safeFileName } from "./model";
import { triggerDownload } from "./download";

export function exportTxt(plainText: string, title: string) {
  if (!plainText.trim()) return;

  const blob = new Blob([plainText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  triggerDownload(url, `${safeFileName(title)}.txt`);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}