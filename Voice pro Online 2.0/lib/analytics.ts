export const YM_ID = 115252706;

export function trackGoal(goal: string) {
  if (typeof window === "undefined") return;

  const w = window as unknown as {
    ym?: (...args: unknown[]) => void;
  };

  if (typeof w.ym === "function") {
    w.ym(YM_ID, "reachGoal", goal);
  }
}