import crypto from "crypto";
import type { NextRequest } from "next/server";

export const FREE_DAILY_LIMIT = 10;
export const PRO_DAILY_LIMIT = 200;
export const COOKIE_NAME = "vp_ai_limit";

const SECRET =
  process.env.AI_LIMIT_SECRET ||
  "voice-pro-default-secret-please-change-in-env";

export type LimitState = {
  sid: string;
  count: number;
  resetAt: number;
  plan: "free" | "pro";
};

function sign(payload: string): string {
  return crypto
    .createHmac("sha256", SECRET)
    .update(payload)
    .digest("base64url");
}

export function encodeState(state: LimitState): string {
  const payload = Buffer.from(JSON.stringify(state)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeState(value: string | undefined): LimitState | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 2) return null;

  const [payload, sig] = parts;
  const expected = sign(payload);

  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
  } catch {
    return null;
  }

  try {
    const json = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );
    if (
      typeof json.sid === "string" &&
      typeof json.count === "number" &&
      typeof json.resetAt === "number" &&
      (json.plan === "free" || json.plan === "pro")
    ) {
      return json as LimitState;
    }
    return null;
  } catch {
    return null;
  }
}

export function getLimitStateFromRequest(request: NextRequest): LimitState {
  const now = Date.now();
  const cookieValue = request.cookies.get(COOKIE_NAME)?.value;
  let state = decodeState(cookieValue);

  if (!state) {
    state = {
      sid: crypto.randomUUID(),
      count: 0,
      resetAt: now + 24 * 60 * 60 * 1000,
      plan: "free",
    };
  }

  if (state.resetAt <= now) {
    state = {
      ...state,
      count: 0,
      resetAt: now + 24 * 60 * 60 * 1000,
    };
  }

  return state;
}

export function getLimitForPlan(plan: "free" | "pro"): number {
  return plan === "pro" ? PRO_DAILY_LIMIT : FREE_DAILY_LIMIT;
}

export function buildSetCookieHeader(state: LimitState): string {
  const value = encodeState(state);
  const maxAge = Math.max(
    60,
    Math.floor((state.resetAt - Date.now()) / 1000)
  );
  return `${COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
}