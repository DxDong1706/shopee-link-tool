"use client";

import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import type { ToastItem } from "@/types/link-tool";
import { cn } from "@/lib/utils";

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === "success"
            ? CheckCircle2
            : toast.variant === "error"
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-xl border px-3.5 py-3 shadow-xl shadow-black/40 backdrop-blur-md transition-all",
              toast.variant === "success" &&
                "border-emerald-500/30 bg-zinc-900/95 text-zinc-100",
              toast.variant === "error" &&
                "border-rose-500/30 bg-zinc-900/95 text-zinc-100",
              toast.variant === "info" &&
                "border-zinc-700/80 bg-zinc-900/95 text-zinc-100"
            )}
          >
            <Icon
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                toast.variant === "success" && "text-emerald-400",
                toast.variant === "error" && "text-rose-400",
                toast.variant === "info" && "text-orange-400"
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug text-zinc-100">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Đóng thông báo"
              className="rounded-md p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
