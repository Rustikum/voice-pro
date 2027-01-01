import { NextRequest, NextResponse } from "next/server";
import { callAiWithFallback, PROMPTS } from "@/lib/ai/router";
import {
  buildSetCookieHeader,
  getLimitForPlan,
  getLimitStateFromRequest,
} from "@/lib/ai/limits";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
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

    const state = getLimitStateFromRequest(request);
    const limit = getLimitForPlan(state.plan);

    if (state.count >= limit) {
      return NextResponse.json(
        {
          error:
            "Дневной лимит ИИ исчерпан. Попробуйте снова через 24 часа.",
          remaining: 0,
          limit,
        },
        {
          status: 429,
          headers: { "Set-Cookie": buildSetCookieHeader(state) },
        }
      );
    }

    const { result, provider, model } = await callAiWithFallback(mode, text);

    const nextState = { ...state, count: state.count + 1 };
    const remaining = Math.max(0, limit - nextState.count);

    console.log(`AI used: ${provider}/${model} (${nextState.count}/${limit})`);

    return NextResponse.json(
      { result, remaining, limit },
      { headers: { "Set-Cookie": buildSetCookieHeader(nextState) } }
    );
  } catch (error: unknown) {
    const e = error as { message?: string };
    console.error("AI route error:", e?.message || error);

    return NextResponse.json(
      {
        error:
          "Не удалось обработать текст. Бесплатные модели могут быть временно недоступны — попробуйте через минуту.",
      },
      { status: 503 }
    );
  }
}