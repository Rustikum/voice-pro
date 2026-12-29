import type { AiMode } from "./types";

export async function improveText(
  text: string,
  mode: AiMode
): Promise<string> {
  const response = await fetch("/api/improve-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, mode }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Request failed: ${response.status}`);
  }

  const data = await response.json();
  return data.result || "";
}