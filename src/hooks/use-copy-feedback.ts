"use client";

import { useCallback, useRef, useState } from "react";
import { copyToClipboard } from "@/lib/clipboard";

export function useCopyFeedback(resetDelayMs = 1800) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copy = useCallback(
    async (text: string, key = "default"): Promise<boolean> => {
      const ok = await copyToClipboard(text);
      if (ok) {
        setCopiedKey(key);
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
          setCopiedKey((current) => (current === key ? null : current));
        }, resetDelayMs);
      }
      return ok;
    },
    [resetDelayMs]
  );

  return { copiedKey, copy };
}
