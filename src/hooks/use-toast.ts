"use client";

import { useCallback, useRef, useState } from "react";
import type { ToastItem, ToastVariant } from "@/types/link-tool";
import { createClientId } from "@/lib/utils";

const TOAST_DURATION_MS = 3200;

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      const id = createClientId("toast");
      setToasts((prev) => [...prev.slice(-3), { id, variant, title, description }]);

      const timer = setTimeout(() => {
        dismissToast(id);
      }, TOAST_DURATION_MS);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  return {
    toasts,
    pushToast,
    dismissToast,
  };
}
