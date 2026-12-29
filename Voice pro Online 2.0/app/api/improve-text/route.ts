import { NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";
export const maxDuration = 60;

const PROMPTS: Record<string, string> = {
  business:
    "Перепиши текст в официально-деловом стиле, сохранив смысл и все факты. Не добавляй новую информацию и не удаляй существующую. Не меняй порядок мыслей. Верни только переработанный текст без пояснений и без кавычек.",
  casual:
    "Перепиши текст в разговорном, дружелюбном стиле, сохранив смысл и все факты. Не добавляй новую информацию и не удаляй существующую. Не меняй порядок мыслей. Верни только переработанный текст без пояснений и без кавычек.",
  grammar:
    "Исправь орфографические, пунктуационные и грамматические ошибки. Не меняй стиль, не перефразируй, не добавляй и не удаляй смысл. Верни только исправленный текст без пояснений и без кавычек.",
  translate_en:
    "Переведи текст на английский язык, сохранив смысл, стиль и структуру абзацев. Верни только перевод без пояснений и без кавычек.",
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { text, mode } = body as { text?: string; mode?: string };

    if (!text || typeof text !== "string" || !text.trim()) {
      return NextResponse.json({ error: "Пустой текст" }, { status: 400 });
    }

    if (!mode || !PROMPTS[mode]) {
      return NextResponse.json(
        { error: "Неизвестный режим обработки" },
        { status: 400 }
      );
    }

    if (text.length > 12000) {
      return NextResponse.json(
        { error: "Текст слишком длинный. Разделите его на части." },
        { status: 413 }
      );
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ИИ-сервис не настроен: отсутствует OPENAI_API_KEY" },
        { status: 503 }
      );
    }

    const client = new OpenAI({
      apiKey,
      baseURL: process.env.OPENAI_BASE_URL || undefined,
      defaultHeaders: {
        "HTTP-Referer": "https://voiceproonline.ru",
        "X-Title": "Voice Pro Online",
      },
    });

    const completion = await client.chat.completions.create({
      model: process.env.AI_MODEL || "google/gemma-4-31b-it:free",
      messages: [
        { role: "system", content: PROMPTS[mode] },
        { role: "user", content: text },
      ],
      max_tokens: 4000,
    });

    const result = completion.choices[0]?.message?.content?.trim() || "";

    if (!result) {
      return NextResponse.json(
        { error: "ИИ не вернул результат" },
        { status: 502 }
      );
    }

    return NextResponse.json({ result });
  } catch (error: unknown) {
    const err = error as {
      status?: number;
      message?: string;
      error?: { message?: string; code?: number };
    };

    console.error("AI route error:", {
      status: err?.status,
      message: err?.message,
      providerError: err?.error,
    });

    if (err?.status === 429 || err?.error?.code === 429) {
      return NextResponse.json(
        {
          error:
            "Бесплатная модель временно перегружена. Попробуйте через несколько секунд.",
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: "Ошибка обработки текста" },
      { status: 500 }
    );
  }
}