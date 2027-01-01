import type { AiMode } from "./types";

export type AiImproveResponse = {
  result: string;
  remaining: number;
  limit: number;
};

export class AiRequestError extends Error {
  remaining?: number;
  limit?: number;
  status: number;

  constructor(message: string, status: number, data?: Partial<AiImproveResponse> & { error?: string }) {
    super(message);
    this.status = status;
    this.remaining = data?.remaining;
    this.limit = data?.limit;
  }
}

export async function improveText(
  text: string,
  mode: AiMode
): Promise<AiImproveResponse> {
  const response = await fetch("/api/improve-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, mode }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new AiRequestError(
      data?.error || `Request failed: ${response.status}`,
      response.status,
      data
    );
  }

  return data as AiImproveResponse;
}