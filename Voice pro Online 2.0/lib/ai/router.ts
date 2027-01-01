import OpenAI from "openai";
import { PROVIDERS } from "./providers";

export const PROMPTS: Record<string, string> = {
  business:
    "Перепиши текст в официально-деловом стиле, сохранив смысл и все факты. Не добавляй новую информацию и не удаляй существующую. Не меняй порядок мыслей. Верни только переработанный текст без пояснений и без кавычек.",
  casual:
    "Перепиши текст в разговорном, дружелюбном стиле, сохранив смысл и все факты. Не добавляй новую информацию и не удаляй существующую. Не меняй порядок мыслей. Верни только переработанный текст без пояснений и без кавычек.",
  grammar:
    "Исправь орфографические, пунктуационные и грамматические ошибки. Не меняй стиль, не перефразируй, не добавляй и не удаляй смысл. Верни только исправленный текст без пояснений и без кавычек.",
  translate_en:
    "Переведи текст на английский язык, сохранив смысл, стиль и структуру абзацев. Верни только перевод без пояснений и без кавычек.",
};

export type AiCallResult = {
  result: string;
  provider: string;
  model: string;
};

export async function callAiWithFallback(
  mode: string,
  text: string
): Promise<AiCallResult> {
  const prompt = PROMPTS[mode];
  if (!prompt) {
    throw new Error("Неизвестный режим обработки");
  }

  const errors: string[] = [];

  for (const provider of PROVIDERS) {
    const apiKey = process.env[provider.apiKeyEnv];
    if (!apiKey) {
      errors.push(`${provider.name}: no key`);
      continue;
    }

    const client = new OpenAI({
      apiKey,
      baseURL: provider.baseURL,
      defaultHeaders:
        provider.name === "openrouter"
          ? {
              "HTTP-Referer": "https://voiceproonline.ru",
              "X-Title": "Voice Pro Online",
            }
          : undefined,
    });

    for (const model of provider.models) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25_000);

      try {
        const completion = await client.chat.completions.create(
          {
            model,
            messages: [
              { role: "system", content: prompt },
              { role: "user", content: text },
            ],
            max_tokens: 4000,
          },
          { signal: controller.signal }
        );

        clearTimeout(timeout);

        const content = completion.choices[0]?.message?.content?.trim();
        if (content) {
          return { result: content, provider: provider.name, model };
        }

        errors.push(`${provider.name}/${model}: empty`);
      } catch (err: unknown) {
        clearTimeout(timeout);
        const e = err as {
          status?: number;
          message?: string;
          error?: { code?: number };
        };
        const status = e?.status ?? e?.error?.code ?? "err";
        errors.push(`${provider.name}/${model}: ${status}`);
        console.warn(`AI fallback: ${provider.name}/${model} failed (${status})`);
      }
    }
  }

  throw new Error(`All AI providers failed: ${errors.join("; ")}`);
}