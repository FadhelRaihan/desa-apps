"use client";

import { useEffect, useState } from "react";

/**
 * Mengelola state feedback alert sementara yang otomatis hilang setelah durasi tertentu (default 3 detik).
 */
export function useAutoDismissFeedback<T>(
  initialValue: T | null = null,
  delayMs = 3000
) {
  const [feedback, setFeedback] = useState<T | null>(initialValue);

  useEffect(() => {
    if (feedback === null || delayMs <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setFeedback(null);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [feedback, delayMs]);

  return [feedback, setFeedback] as const;
}
