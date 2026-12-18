"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Clock,
  CloudOff,
  History as HistoryIcon,
  RefreshCw,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import type { HistoryEntry, SyncStatus, ToastVariant } from "@/types/link-tool";
import { formatLinksForClipboard } from "@/lib/url-processor";
import { formatVietnameseDateTime, cn } from "@/lib/utils";
import { useCopyFeedback } from "@/hooks/use-copy-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface HistoryTabProps {
  entries: HistoryEntry[];
  syncStatus: SyncStatus;
  onSyncNow: () => void;
  onDeleteEntries: (ids: string[]) => Promise<boolean>;
  onClearAll: () => Promise<boolean>;
  onReopenSession: (entry: HistoryEntry) => void;
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

type DetailSection = "result" | "original" | "links";

export function HistoryTab({
  entries,
  syncStatus,
  onSyncNow,
  onDeleteEntries,
  onClearAll,
  onReopenSession,
  onNotify,
}: HistoryTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailSection>("result");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);

  const { copiedKey, copy } = useCopyFeedback();

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.resultContent.toLowerCase().includes(q) ||
        entry.originalContent.toLowerCase().includes(q) ||
        entry.oldLinks.some((url) => url.toLowerCase().includes(q)) ||
        entry.newLinks.some((url) => url.toLowerCase().includes(q))
    );
  }, [entries, searchQuery]);

  const activeSelectedIds = useMemo(() => {
    const existing = new Set(entries.map((e) => e.id));
    return Array.from(selectedIds).filter((id) => existing.has(id));
  }, [entries, selectedIds]);

  const allFilteredSelected =
    filteredEntries.length > 0 &&
    filteredEntries.every((entry) => selectedIds.has(entry.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredEntries.map((entry) => entry.id)));
    }
  };

  const handleCopyText = async (text: string, key: string, label: string) => {
    const ok = await copy(text, key);
    if (ok) {
      onNotify("success", `Đã sao chép ${label}`);
    } else {
      onNotify("error", "Không thể sao chép", "Trình duyệt từ chối quyền clipboard.");
    }
  };

  const handleDeleteSelected = async () => {
    if (activeSelectedIds.length === 0) return;
    setBusyDelete(true);
    try {
      const ok = await onDeleteEntries(activeSelectedIds);
      if (ok) {
        if (expandedId && activeSelectedIds.includes(expandedId)) {
          setExpandedId(null);
        }
        setSelectedIds(new Set());
        onNotify("info", `Đã xóa ${activeSelectedIds.length} bản ghi lịch sử`);
      }
    } finally {
      setBusyDelete(false);
    }
  };

  const handleDeleteOne = async (id: string) => {
    setBusyDelete(true);
    try {
      const ok = await onDeleteEntries([id]);
      if (ok) {
        if (expandedId === id) {
          setExpandedId(null);
        }
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        onNotify("info", "Đã xóa 1 mục khỏi lịch sử");
      }
    } finally {
      setBusyDelete(false);
    }
  };

  const handleConfirmClear = async () => {
    setBusyDelete(true);
    try {
      const ok = await onClearAll();
      if (ok) {
        setConfirmClearAll(false);
        setExpandedId(null);
        setSelectedIds(new Set());
        onNotify("info", "Đã xóa toàn bộ lịch sử xử lý");
      }
    } finally {
      setBusyDelete(false);
    }
  };

  const toggleExpand = (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      setDetailTab("result");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 sm:text-2xl">
            Lịch sử xử lý
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Mỗi lần thay thế thành công được lưu vào Supabase và tự động đồng bộ giữa máy tính và điện thoại.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onSyncNow}
            disabled={syncStatus === "syncing"}
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", syncStatus === "syncing" && "animate-spin")}
            />
            Đồng bộ ngay
          </Button>

          {activeSelectedIds.length > 0 && (
            <Button
              variant="danger"
              size="sm"
              onClick={handleDeleteSelected}
              disabled={busyDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa đã chọn ({activeSelectedIds.length})
            </Button>
          )}

          {entries.length > 0 && (
            confirmClearAll ? (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5">
                <span className="text-xs text-rose-300">
                  Xóa tất cả {entries.length} mục?
                </span>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleConfirmClear}
                  disabled={busyDelete}
                >
                  Xác nhận
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmClearAll(false)}
                >
                  Hủy
                </Button>
              </div>
            ) : (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmClearAll(true)}
                disabled={busyDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Xóa tất cả
              </Button>
            )
          )}
        </div>
      </div>

      {/* Search & Select All Bar */}
      {entries.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleSelectAllFiltered}
              className="shrink-0"
            >
              {allFilteredSelected ? (
                <CheckSquare className="h-3.5 w-3.5 text-orange-400" />
              ) : (
                <Square className="h-3.5 w-3.5" />
              )}
              {allFilteredSelected ? "Bỏ chọn" : "Chọn tất cả"}
            </Button>

            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên phiên, nội dung hoặc URL..."
                className="pl-9"
                aria-label="Tìm kiếm trong lịch sử"
              />
            </div>
          </div>

          <p className="text-xs text-zinc-500">
            Hiển thị {filteredEntries.length} / {entries.length} bản ghi
          </p>
        </div>
      )}

      {/* Content */}
      {entries.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 ring-1 ring-zinc-800">
              <HistoryIcon className="h-5 w-5 text-zinc-500" />
            </div>
            <p className="mt-4 text-sm font-medium text-zinc-200">
              Chưa có lịch sử xử lý nào
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500">
              Khi bạn thực hiện thay thế link thành công ở tab Thay Link, toàn bộ phiên xử lý sẽ được lưu an toàn trong tài khoản của bạn.
            </p>
          </CardContent>
        </Card>
      ) : filteredEntries.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-zinc-400">
            Không tìm thấy bản ghi nào khớp với từ khóa &ldquo;{searchQuery}&rdquo;.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((entry) => {
            const isExpanded = expandedId === entry.id;
            const isSelected = selectedIds.has(entry.id);
            const fallbackPreview = entry.resultContent
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean)
              .slice(0, 2)
              .join(" · ");

            return (
              <Card
                key={entry.id}
                className={cn(
                  "overflow-hidden transition-colors",
                  isSelected && "border-orange-500/40"
                )}
              >
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleSelect(entry.id)}
                      aria-label={`Chọn bản ghi ${entry.title || entry.id}`}
                      className="mt-0.5 rounded p-0.5 text-zinc-500 transition-colors hover:text-orange-400 cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare className="h-4.5 w-4.5 text-orange-400" />
                      ) : (
                        <Square className="h-4.5 w-4.5" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.title && (
                          <span className="truncate text-sm font-semibold text-zinc-100">
                            {entry.title}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs text-zinc-400 tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-zinc-500" />
                          {formatVietnameseDateTime(entry.createdAt)}
                        </span>
                        <Badge variant="accent">
                          {entry.oldLinks.length} link
                        </Badge>
                        {entry.pendingSync && (
                          <Badge variant="warning">
                            <CloudOff className="h-3 w-3" />
                            Chờ đồng bộ
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-zinc-400">
                        {fallbackPreview || "(Nội dung trống)"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 pl-7 sm:pl-0">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onReopenSession(entry)}
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      Mở lại
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        handleCopyText(
                          entry.resultContent,
                          `result-${entry.id}`,
                          "nội dung sau thay thế"
                        )
                      }
                    >
                      {copiedKey === `result-${entry.id}` ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Đã sao chép
                        </>
                      ) : (
                        <>
                          <ClipboardCopy className="h-3.5 w-3.5" />
                          Sao chép
                        </>
                      )}
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleExpand(entry.id)}
                    >
                      {isExpanded ? (
                        <>
                          Thu gọn
                          <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Chi tiết
                          <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteOne(entry.id)}
                      disabled={busyDelete}
                      title="Xóa bản ghi này"
                      aria-label="Xóa bản ghi lịch sử"
                      className="hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-zinc-800/80 bg-zinc-950/60 p-4 sm:px-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                        {(
                          [
                            { id: "result", label: "Sau thay thế" },
                            { id: "original", label: "Nội dung gốc" },
                            {
                              id: "links",
                              label: `Danh sách link (${entry.oldLinks.length})`,
                            },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setDetailTab(tab.id)}
                            className={cn(
                              "rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                              detailTab === tab.id
                                ? "bg-zinc-800 text-zinc-100"
                                : "text-zinc-400 hover:text-zinc-200"
                            )}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      {detailTab === "original" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleCopyText(
                              entry.originalContent,
                              `orig-${entry.id}`,
                              "nội dung gốc"
                            )
                          }
                        >
                          {copiedKey === `orig-${entry.id}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <ClipboardCopy className="h-3.5 w-3.5" />
                          )}
                          Sao chép bản gốc
                        </Button>
                      )}

                      {detailTab === "links" && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleCopyText(
                                formatLinksForClipboard(entry.oldLinks),
                                `old-${entry.id}`,
                                "danh sách link cũ"
                              )
                            }
                          >
                            {copiedKey === `old-${entry.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <ClipboardCopy className="h-3.5 w-3.5" />
                            )}
                            Chép link cũ
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleCopyText(
                                formatLinksForClipboard(entry.newLinks),
                                `new-${entry.id}`,
                                "danh sách link mới"
                              )
                            }
                          >
                            {copiedKey === `new-${entry.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <ClipboardCopy className="h-3.5 w-3.5" />
                            )}
                            Chép link mới
                          </Button>
                        </div>
                      )}
                    </div>

                    {detailTab === "result" && (
                      <pre className="max-h-[340px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 font-sans text-sm leading-relaxed text-zinc-100">
                        {entry.resultContent}
                      </pre>
                    )}

                    {detailTab === "original" && (
                      <pre className="max-h-[340px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 font-sans text-sm leading-relaxed text-zinc-300">
                        {entry.originalContent}
                      </pre>
                    )}

                    {detailTab === "links" && (
                      <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                        {entry.oldLinks.map((oldUrl, idx) => (
                          <div
                            key={`${entry.id}_${idx}`}
                            className="grid grid-cols-1 items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950 p-2.5 md:grid-cols-[auto_1fr_auto_1fr]"
                          >
                            <span className="inline-flex h-6 w-7 items-center justify-center rounded bg-zinc-900 font-mono text-[11px] text-zinc-400">
                              #{idx + 1}
                            </span>
                            <span className="break-all font-mono text-xs text-zinc-400">
                              {oldUrl}
                            </span>
                            <ArrowRight className="hidden h-3.5 w-3.5 text-emerald-400 md:block" />
                            <span className="break-all font-mono text-xs text-emerald-300">
                              {entry.newLinks[idx] ?? ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
