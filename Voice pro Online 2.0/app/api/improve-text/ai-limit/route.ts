import { NextRequest, NextResponse } from "next/server";
import {
  buildSetCookieHeader,
  getLimitForPlan,
  getLimitStateFromRequest,
} from "@/lib/ai/limits";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const state = getLimitStateFromRequest(request);
  const limit = getLimitForPlan(state.plan);

  return NextResponse.json(
    {
      remaining: Math.max(0, limit - state.count),
      limit,
      resetAt: state.resetAt,
    },
    { headers: { "Set-Cookie": buildSetCookieHeader(state) } }
  );
}