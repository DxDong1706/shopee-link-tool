"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  Cloud,
  CloudOff,
  History,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Settings,
  Sparkles,
} from "lucide-react";
import type { AppTab, SyncStatus, UserProfile } from "@/types/link-tool";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  profile: UserProfile;
  historyCount: number;
  savedPostsCount: number;
  syncStatus: SyncStatus;
  pendingCount: number;
  onSyncNow: () => void;
  onSignOut: () => void;
  signingOut: boolean;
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
    description: "Đồng bộ đa thiết bị",
    icon: History,
  },
  {
    id: "saved",
    label: "Bài viết đã lưu",
    shortLabel: "Bài lưu",
    description: "Mẫu bài đăng tái sử dụng",
    icon: Bookmark,
  },
  {
    id: "account",
    label: "Cài đặt tài khoản",
    shortLabel: "Tài khoản",
    description: "Hồ sơ & bảo mật",
    icon: Settings,
  },
];

function SyncPill({
  status,
  pendingCount,
  onSyncNow,
}: {
  status: SyncStatus;
  pendingCount: number;
  onSyncNow: () => void;
}) {
  const isSpinning = status === "syncing";

  return (
    <button
      type="button"
      onClick={onSyncNow}
      disabled={isSpinning}
      title="Bấm để đồng bộ dữ liệu ngay"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:cursor-wait",
        status === "synced" &&
          "border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15",
        status === "syncing" &&
          "border-zinc-700 bg-zinc-900 text-zinc-300",
        status === "offline" &&
          "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/15",
        status === "error" &&
          "border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/15",
        status === "idle" &&
          "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
      )}
    >
      {status === "syncing" ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : status === "offline" ? (
        <CloudOff className="h-3.5 w-3.5" />
      ) : status === "error" ? (
        <AlertTriangle className="h-3.5 w-3.5" />
      ) : (
        <Cloud className="h-3.5 w-3.5" />
      )}
      <span>
        {status === "syncing"
          ? "Đang đồng bộ..."
          : status === "offline"
            ? pendingCount > 0
              ? `Ngoại tuyến (${pendingCount})`
              : "Ngoại tuyến"
            : status === "error"
              ? "Lỗi đồng bộ"
              : pendingCount > 0
                ? `Chờ đồng bộ (${pendingCount})`
                : "Đã đồng bộ"}
      </span>
      {status !== "syncing" && <RefreshCw className="h-3 w-3 opacity-70" />}
    </button>
  );
}

export function AppShell({
  activeTab,
  onTabChange,
  profile,
  historyCount,
  savedPostsCount,
  syncStatus,
  pendingCount,
  onSyncNow,
  onSignOut,
  signingOut,
  children,
}: AppShellProps) {
  const getCountForTab = (id: AppTab): number => {
    if (id === "history") return historyCount;
    if (id === "saved") return savedPostsCount;
    return 0;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-68 lg:shrink-0 lg:flex-col lg:border-r lg:border-zinc-800/80 lg:bg-zinc-950/95">
        <div className="flex items-center gap-3 border-b border-zinc-800/80 px-5 py-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <span className="block truncate text-sm font-semibold tracking-tight text-zinc-100">
              Shopee Link Tool
            </span>
            <p className="truncate text-[11px] text-zinc-500">
              Đồng bộ Supabase Cloud
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Điều hướng chính">
          <p className="px-2.5 pt-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Không gian làm việc
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const count = getCountForTab(item.id);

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
                    <span className="truncate text-sm font-medium">{item.label}</span>
                    {count > 0 && (
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                          isActive
                            ? "bg-orange-500/20 text-orange-300"
                            : "bg-zinc-800 text-zinc-400"
                        )}
                      >
                        {count}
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

        {/* Sync Status & User Footer */}
        <div className="space-y-3 border-t border-zinc-800/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <SyncPill
              status={syncStatus}
              pendingCount={pendingCount}
              onSyncNow={onSyncNow}
            />
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-xs font-semibold uppercase text-orange-300">
                {(profile.displayName || profile.email || "U").slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-zinc-100">
                  {profile.displayName}
                </p>
                <p className="truncate text-[11px] text-zinc-500" title={profile.email}>
                  {profile.email}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onSignOut}
              disabled={signingOut}
              className="mt-2.5 w-full justify-start text-zinc-400 hover:text-rose-300"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              {signingOut ? "Đang đăng xuất..." : "Đăng xuất"}
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile & Tablet Sticky Header + 5-Tab Bar */}
        <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/92 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold tracking-tight text-zinc-100">
                  Shopee Link Tool
                </h1>
                <p className="truncate text-[11px] text-zinc-500">
                  {profile.displayName || profile.email}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <SyncPill
                status={syncStatus}
                pendingCount={pendingCount}
                onSyncNow={onSyncNow}
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={onSignOut}
                disabled={signingOut}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="hover:text-rose-400"
              >
                {signingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          <nav
            className="flex gap-1.5 overflow-x-auto px-3 pb-3"
            aria-label="Chuyển tab công cụ"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const count = getCountForTab(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    "flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                    isActive
                      ? "bg-orange-500 text-zinc-950 font-semibold"
                      : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.shortLabel}</span>
                  {count > 0 && (
                    <span
                      className={cn(
                        "rounded px-1 text-[10px] tabular-nums",
                        isActive
                          ? "bg-zinc-950/20 text-zinc-950"
                          : "bg-zinc-800 text-zinc-300"
                      )}
                    >
                      {count}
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
