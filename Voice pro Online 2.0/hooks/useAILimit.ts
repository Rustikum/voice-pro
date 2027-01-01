"use client";

import { useCallback, useEffect, useState } from "react";

export function useAiLimit() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limit, setLimit] = useState<number>(10);
  const [resetAt, setResetAt] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/ai-limit");
      if (!res.ok) return;
      const data = await res.json();
      setRemaining(data.remaining);
      setLimit(data.limit);
      setResetAt(data.resetAt);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { remaining, limit, resetAt, setRemaining, setLimit, refresh };
}