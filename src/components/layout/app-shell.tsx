"use client";

import * as React from "react";
import { ArrowLeftRight, History, Link2, ShieldCheck, Sparkles } from "lucide-react";
import type { AppTab } from "@/types/link-tool";
import { cn } from "@/lib/utils";

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  historyCount: number;
  children: React.ReactNode;
}

interface NavItemConfig {
  id: AppTab;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: "replace",
    label: "Thay Link",
    shortLabel: "Thay Link",
    description: "Thay 1-1 theo thứ tự",
    icon: ArrowLeftRight,
  },
  {
    id: "extract",
    label: "Tách Link",
    shortLabel: "Tách Link",
    description: "Trích xuất URL độc lập",
    icon: Link2,
  },
  {
    id: "history",
    label: "Lịch sử",
    shortLabel: "Lịch sử",
    description: "Lưu trên trình duyệt",
    icon: History,
  },
];

export function AppShell({
  activeTab,
  onTabChange,
  historyCount,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-zinc-800/80 lg:bg-zinc-950/95">
        <div className="flex items-center gap-3 border-b border-zinc-800/80 px-5 py-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold tracking-tight text-zinc-100">
                Shopee Link Tool
              </span>
            </div>
            <p className="truncate text-[11px] text-zinc-500">
              Xử lý bài đăng khuyến mãi
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Điều hướng chính">
          <p className="px-2.5 pt-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Công cụ
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer",
                  isActive
                    ? "bg-zinc-900 text-zinc-100 ring-1 ring-zinc-800"
                    : "text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-200"
                )}
              >
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                    isActive
                      ? "bg-orange-500/15 text-orange-400"
                      : "bg-zinc-900 text-zinc-500 group-hover:text-zinc-300"
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{item.label}</span>
                    {item.id === "history" && historyCount > 0 && (
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                          isActive
                            ? "bg-orange-500/20 text-orange-300"
                            : "bg-zinc-800 text-zinc-400"
                        )}
                      >
                        {historyCount}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-zinc-500">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-zinc-800/80 p-4">
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Quy tắc thay thế 1-1</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
              Thay đúng thứ tự xuất hiện, không tự sắp xếp, giữ nguyên 100% nội
              dung gốc. Dữ liệu chỉ lưu cục bộ trên trình duyệt của bạn.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile & Tablet Sticky Header + Tab Bar */}
        <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
                  Shopee Link Tool
                </h1>
                <p className="text-[11px] text-zinc-500">
                  Thay thế &amp; tách link chuẩn 1-1
                </p>
              </div>
            </div>
          </div>

          <nav
            className="grid grid-cols-3 gap-1.5 px-3 pb-3"
            aria-label="Chuyển tab công cụ"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                    isActive
                      ? "bg-orange-500 text-zinc-950 font-semibold"
                      : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.shortLabel}</span>
                  {item.id === "history" && historyCount > 0 && (
                    <span
                      className={cn(
                        "rounded px-1 py-0.2 text-[10px] tabular-nums",
                        isActive
                          ? "bg-zinc-950/20 text-zinc-950"
                          : "bg-zinc-800 text-zinc-300"
                      )}
                    >
                      {historyCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
