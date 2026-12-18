"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookmarkPlus,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  FileText,
  Link2,
  ListChecks,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type {
  ExtractedLink,
  HistoryEntry,
  ReplaceResult,
  SavedPost,
  ToastVariant,
} from "@/types/link-tool";
import {
  extractUrlsWithSpans,
  formatLinksForClipboard,
  isValidHttpUrl,
  parseNewLinks,
  replaceLinksInOrder,
  updateExtractedLink,
} from "@/lib/url-processor";
import { clearDraft, loadDraft, saveDraft } from "@/lib/offline-sync";
import { useCopyFeedback } from "@/hooks/use-copy-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface ReplaceLoadRequest {
  nonce: number;
  title: string;
  originalContent: string;
  newLinksRaw?: string;
}

interface ReplaceLinksTabProps {
  userId: string;
  loadRequest: ReplaceLoadRequest | null;
  onSaveHistory: (data: {
    title: string;
    originalContent: string;
    oldLinks: string[];
    newLinks: string[];
    resultContent: string;
  }) => Promise<HistoryEntry>;
  onSaveAsPost: (title: string, content: string) => Promise<SavedPost | null>;
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

const SAMPLE_SHOPEE_POST = `🔥 DEAL HOT SHOPEE 12H TRƯA NAY 🔥

1. Mã giảm 50% tối đa 50K toàn sàn:
👉 https://s.shopee.vn/7fJ2kLmN3p

2. Deal Flash Sale 1K mỹ phẩm chính hãng:
🛒 https://shope.ee/9zQx8WvU2k (số lượng có hạn!)

3. Freeship 0Đ đơn từ 0Đ, lưu ngay tại đây:
✅ https://shopee.vn/m/ma-giam-gia?utm_source=promo&ref=top

Nhanh tay kẻo hết mã nha cả nhà ❤️`;

export function ReplaceLinksTab({
  userId,
  loadRequest,
  onSaveHistory,
  onSaveAsPost,
  onNotify,
}: ReplaceLinksTabProps) {
  const [sessionTitle, setSessionTitle] = useState("");
  const [originalContent, setOriginalContent] = useState("");
  const [extractedSnapshot, setExtractedSnapshot] = useState<string | null>(null);
  const [oldLinks, setOldLinks] = useState<ExtractedLink[]>([]);
  const [hasExtractedOnce, setHasExtractedOnce] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");

  const [newLinksRaw, setNewLinksRaw] = useState("");
  const [replaceResult, setReplaceResult] = useState<ReplaceResult | null>(null);
  const [previewMode, setPreviewMode] = useState<"content" | "mapping">("content");
  const [savingResult, setSavingResult] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);

  const draftHydratedRef = useRef(false);
  const [appliedLoadNonce, setAppliedLoadNonce] = useState<number | null>(null);

  const { copiedKey, copy } = useCopyFeedback();

  // Apply external load requests (reopening a history item or loading a saved post)
  if (loadRequest && loadRequest.nonce !== appliedLoadNonce) {
    setAppliedLoadNonce(loadRequest.nonce);
    setSessionTitle(loadRequest.title);
    setOriginalContent(loadRequest.originalContent);
    const found = extractUrlsWithSpans(loadRequest.originalContent);
    setOldLinks(found);
    setExtractedSnapshot(loadRequest.originalContent);
    setHasExtractedOnce(true);
    setEditingId(null);
    setNewLinksRaw(loadRequest.newLinksRaw ?? "");
    setReplaceResult(null);
  }

  // Restore local draft asynchronously after mount so SSR HTML stays identical
  useEffect(() => {
    const timer = setTimeout(() => {
      const draft = loadDraft(userId);
      if (draft && (draft.originalContent || draft.newLinksRaw || draft.title)) {
        setSessionTitle(draft.title);
        setOriginalContent(draft.originalContent);
        setNewLinksRaw(draft.newLinksRaw);
        if (draft.originalContent.trim()) {
          const found = extractUrlsWithSpans(draft.originalContent);
          setOldLinks(found);
          setExtractedSnapshot(draft.originalContent);
          setHasExtractedOnce(true);
        }
      }
      draftHydratedRef.current = true;
    }, 0);
    return () => clearTimeout(timer);
  }, [userId]);

  // Auto-save local draft while typing (offline-safe)
  useEffect(() => {
    if (!draftHydratedRef.current) return;
    const timer = setTimeout(() => {
      if (!sessionTitle && !originalContent && !newLinksRaw) {
        clearDraft(userId);
      } else {
        saveDraft(userId, {
          title: sessionTitle,
          originalContent,
          newLinksRaw,
          updatedAt: new Date().toISOString(),
        });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [userId, sessionTitle, originalContent, newLinksRaw]);

  const newLinks = useMemo(() => parseNewLinks(newLinksRaw), [newLinksRaw]);

  const invalidNewLinkCount = useMemo(
    () => newLinks.filter((url) => !isValidHttpUrl(url)).length,
    [newLinks]
  );

  const isContentStale =
    hasExtractedOnce &&
    extractedSnapshot !== null &&
    originalContent !== extractedSnapshot;

  const oldCount = oldLinks.length;
  const newCount = newLinks.length;
  const isCountMatched = oldCount > 0 && oldCount === newCount;
  const hasEmptyOldLink = oldLinks.some((item) => item.url.trim().length === 0);
  const canReplace = isCountMatched && !isContentStale && !hasEmptyOldLink && !savingResult;

  const handleExtractLinks = () => {
    if (!originalContent.trim()) {
      setOldLinks([]);
      setExtractedSnapshot(originalContent);
      setHasExtractedOnce(true);
      setReplaceResult(null);
      onNotify("info", "Chưa có nội dung gốc", "Hãy dán bài đăng Shopee vào ô nội dung gốc trước.");
      return;
    }

    const found = extractUrlsWithSpans(originalContent);
    setOldLinks(found);
    setExtractedSnapshot(originalContent);
    setHasExtractedOnce(true);
    setEditingId(null);
    setReplaceResult(null);

    if (found.length === 0) {
      onNotify(
        "error",
        "Không tìm thấy URL nào",
        "Kiểm tra xem bài đăng đã có đường dẫn bắt đầu bằng http:// hoặc https:// chưa."
      );
      return;
    }

    onNotify(
      "success",
      `Đã tách ${found.length} link cũ`,
      "Thứ tự xuất hiện được giữ nguyên tuyệt đối."
    );
  };

  const handleLoadSample = () => {
    setSessionTitle("Deal Hot Shopee 12H Trưa Nay");
    setOriginalContent(SAMPLE_SHOPEE_POST);
    const found = extractUrlsWithSpans(SAMPLE_SHOPEE_POST);
    setOldLinks(found);
    setExtractedSnapshot(SAMPLE_SHOPEE_POST);
    setHasExtractedOnce(true);
    setEditingId(null);
    setNewLinksRaw(
      "https://s.shopee.vn/newLinkDeal01\nhttps://s.shopee.vn/newLinkDeal02\nhttps://s.shopee.vn/newLinkDeal03"
    );
    setReplaceResult(null);
    onNotify("info", "Đã tải bài đăng mẫu", "Bạn có thể thử bấm Thay thế Link ngay.");
  };

  const handleSaveTemplate = async () => {
    if (!originalContent.trim()) {
      onNotify("error", "Chưa có nội dung để lưu", "Hãy dán nội dung bài đăng trước.");
      return;
    }

    const derivedTitle =
      sessionTitle.trim() ||
      originalContent
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find(Boolean)
        ?.slice(0, 80) ||
      "Bài viết mẫu Shopee";

    setSavingTemplate(true);
    try {
      const saved = await onSaveAsPost(derivedTitle, originalContent);
      if (saved) {
        onNotify(
          "success",
          saved.pendingSync
            ? "Đã lưu bài viết tạm (chờ đồng bộ)"
            : "Đã lưu vào Bài viết đã lưu",
          saved.title
        );
      }
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleClearOriginal = () => {
    setSessionTitle("");
    setOriginalContent("");
    setExtractedSnapshot(null);
    setOldLinks([]);
    setHasExtractedOnce(false);
    setEditingId(null);
    setReplaceResult(null);
    clearDraft(userId);
  };

  const handleCopyAllOldLinks = async () => {
    const formatted = formatLinksForClipboard(oldLinks.map((item) => item.url));
    if (!formatted) {
      onNotify("error", "Không có link cũ để sao chép");
      return;
    }

    const ok = await copy(formatted, "old-links");
    if (ok) {
      onNotify(
        "success",
        `Đã sao chép ${oldLinks.length} link cũ`,
        "Mỗi URL trên một dòng riêng, không đánh số."
      );
    } else {
      onNotify("error", "Không thể sao chép", "Trình duyệt chặn quyền clipboard.");
    }
  };

  const handleStartEditOldLink = (item: ExtractedLink) => {
    setEditingId(item.id);
    setEditingValue(item.url);
  };

  const handleSaveEditOldLink = (id: string) => {
    const trimmed = editingValue.trim();
    if (!trimmed) {
      onNotify("error", "URL không được để trống", "Hãy nhập URL hợp lệ hoặc xóa dòng này.");
      return;
    }

    setOldLinks((prev) => updateExtractedLink(originalContent, prev, id, trimmed));
    setEditingId(null);
    setReplaceResult(null);
    onNotify("info", "Đã cập nhật link cũ");
  };

  const handleDeleteOldLink = (id: string) => {
    setOldLinks((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) {
      setEditingId(null);
    }
    setReplaceResult(null);
    onNotify(
      "info",
      "Đã xóa 1 link khỏi danh sách",
      "URL đã xóa sẽ được giữ nguyên trong bài đăng gốc."
    );
  };

  const handleCountNewLinks = () => {
    const parsed = parseNewLinks(newLinksRaw);
    const normalized = formatLinksForClipboard(parsed);
    if (normalized !== newLinksRaw.trim()) {
      setNewLinksRaw(normalized);
    }

    if (parsed.length === 0) {
      onNotify("info", "Hiện có 0 link mới", "Dán danh sách link mới, mỗi link một dòng.");
      return;
    }

    if (oldCount === 0) {
      onNotify("info", `Đã đếm: ${parsed.length} link mới`, "Hãy bấm Tách Link ở nội dung gốc.");
      return;
    }

    if (parsed.length === oldCount) {
      onNotify(
        "success",
        `Khớp hoàn toàn: ${parsed.length}/${oldCount} link`,
        "Bạn có thể bấm Thay thế Link ngay bây giờ."
      );
      return;
    }

    const diff = Math.abs(oldCount - parsed.length);
    const statusText =
      parsed.length < oldCount
        ? `Đang thiếu ${diff} link mới.`
        : `Đang thừa ${diff} link mới.`;
    onNotify("error", `Đã đếm: ${parsed.length} link mới (cần ${oldCount})`, statusText);
  };

  const handleReplace = async () => {
    if (isContentStale) {
      onNotify(
        "error",
        "Nội dung gốc đã thay đổi",
        "Vui lòng bấm Tách Link lại trước khi thay thế."
      );
      return;
    }

    if (oldCount === 0) {
      onNotify("error", "Chưa có link cũ", "Hãy tách link từ nội dung gốc trước.");
      return;
    }

    if (oldCount !== newCount) {
      onNotify(
        "error",
        "Số lượng link không khớp",
        `Có ${oldCount} link cũ nhưng có ${newCount} link mới.`
      );
      return;
    }

    setSavingResult(true);
    try {
      const result = replaceLinksInOrder(originalContent, oldLinks, newLinks);
      setReplaceResult(result);
      setPreviewMode("content");

      const saved = await onSaveHistory({
        title: sessionTitle.trim(),
        originalContent,
        oldLinks: oldLinks.map((item) => item.url),
        newLinks,
        resultContent: result.content,
      });

      onNotify(
        "success",
        `Thay thế thành công ${result.replacements.length} link`,
        saved.pendingSync
          ? "Đang ngoại tuyến — đã lưu tạm và sẽ đồng bộ khi có mạng."
          : "Kết quả đã được đồng bộ lên Supabase."
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Đã xảy ra lỗi khi thay thế link.";
      onNotify("error", "Không thể thay thế link", message);
    } finally {
      setSavingResult(false);
    }
  };

  const handleCopyResult = async () => {
    if (!replaceResult) return;
    const ok = await copy(replaceResult.content, "result-content");
    if (ok) {
      onNotify("success", "Đã sao chép nội dung hoàn chỉnh", "Sẵn sàng dán lên kênh bán hàng.");
    } else {
      onNotify("error", "Không thể sao chép", "Vui lòng chọn thủ công và sao chép.");
    }
  };

  const renderMatchStatus = () => {
    if (isContentStale) {
      return {
        label: "Cần tách lại",
        badgeVariant: "warning" as const,
        helper: "Nội dung gốc vừa thay đổi sau lần tách gần nhất",
      };
    }
    if (oldCount === 0) {
      return {
        label: hasExtractedOnce ? "0 link tìm thấy" : "Chờ tách link",
        badgeVariant: "neutral" as const,
        helper: "Dán bài đăng và bấm Tách Link để bắt đầu",
      };
    }
    if (newCount === 0) {
      return {
        label: `Thiếu ${oldCount} link mới`,
        badgeVariant: "warning" as const,
        helper: `Cần nhập đúng ${oldCount} link mới (mỗi dòng 1 link)`,
      };
    }
    if (oldCount === newCount) {
      return {
        label: "Khớp hoàn toàn",
        badgeVariant: "success" as const,
        helper: `Sẵn sàng thay thế 1-1 cho ${oldCount} liên kết`,
      };
    }
    const diff = Math.abs(oldCount - newCount);
    return {
      label: newCount < oldCount ? `Thiếu ${diff} link mới` : `Thừa ${diff} link mới`,
      badgeVariant: "danger" as const,
      helper: `Cần đúng ${oldCount} link mới để thực hiện thay thế`,
    };
  };

  const matchStatus = renderMatchStatus();

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 sm:text-2xl">
            Thay thế liên kết Shopee
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Tách URL theo đúng thứ tự xuất hiện, thay thế 1-1 chuẩn xác và tự động đồng bộ lịch sử lên Supabase.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleLoadSample}>
            <Sparkles className="h-3.5 w-3.5 text-orange-400" />
            Dán mẫu thử
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveTemplate}
            disabled={!originalContent.trim() || savingTemplate}
          >
            {savingTemplate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BookmarkPlus className="h-3.5 w-3.5 text-orange-400" />
            )}
            Lưu bài viết mẫu
          </Button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Link cũ đã tách</span>
            <Link2 className="h-4 w-4 text-zinc-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums text-zinc-100">
              {oldCount}
            </span>
            <span className="text-xs text-zinc-500">URL trong bài gốc</span>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Link mới đã nhập</span>
            <ListChecks className="h-4 w-4 text-zinc-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums text-zinc-100">
              {newCount}
            </span>
            <span className="text-xs text-zinc-500">URL thay thế</span>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">Trạng thái đối khớp</span>
            <Badge variant={matchStatus.badgeVariant}>{matchStatus.label}</Badge>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-zinc-400">
            {matchStatus.helper}
          </p>
        </div>
      </div>

      {/* Section A: Nội dung gốc */}
      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Badge variant="accent">Bước 1</Badge>
              <CardTitle>Nội dung gốc</CardTitle>
            </div>
            <CardDescription>
              Dán toàn bộ bài đăng Shopee. Bản nháp tự động lưu cục bộ khi bạn nhập để tránh mất dữ liệu khi mất mạng.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(originalContent.length > 0 || sessionTitle.length > 0) && (
              <Button variant="ghost" size="sm" onClick={handleClearOriginal}>
                <Trash2 className="h-3.5 w-3.5" />
                Xóa
              </Button>
            )}
            <Button variant="primary" size="md" onClick={handleExtractLinks}>
              <Link2 className="h-4 w-4" />
              Tách Link
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            value={sessionTitle}
            onChange={(e) => setSessionTitle(e.target.value)}
            placeholder="Tên phiên xử lý (tùy chọn — ví dụ: Deal 12H ngày 18/12)"
            maxLength={200}
            aria-label="Tên phiên xử lý"
          />
          <Textarea
            value={originalContent}
            onChange={(e) => setOriginalContent(e.target.value)}
            placeholder="Dán nội dung bài đăng khuyến mãi Shopee tại đây...&#10;&#10;Ví dụ:&#10;Mã giảm giá A: https://old1.com&#10;Mã giảm giá B: https://old2.com"
            className="min-h-[200px] text-sm"
            aria-label="Nội dung gốc bài đăng Shopee"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span>
              {originalContent.length.toLocaleString("vi-VN")} ký tự ·{" "}
              {originalContent ? originalContent.split(/\r?\n/).length : 0} dòng
            </span>
            {isContentStale && (
              <button
                type="button"
                onClick={handleExtractLinks}
                className="inline-flex items-center gap-1.5 font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Nội dung vừa sửa — Bấm để tách link lại
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Section B & C */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Section B: Danh sách link cũ */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Badge variant="neutral">Bước 2</Badge>
                <CardTitle>Danh sách link cũ</CardTitle>
                <Badge variant={oldCount > 0 ? "accent" : "neutral"}>{oldCount}</Badge>
              </div>
              <CardDescription>
                Mỗi link một dòng theo thứ tự xuất hiện. Có thể sửa hoặc xóa link không muốn thay.
              </CardDescription>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyAllOldLinks}
              disabled={oldCount === 0}
            >
              {copiedKey === "old-links" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Đã sao chép
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Sao chép tất cả link cũ
                </>
              )}
            </Button>
          </CardHeader>
          <CardContent className="flex-1">
            {oldCount === 0 ? (
              <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 px-6 text-center">
                <Link2 className="h-8 w-8 text-zinc-600" />
                <p className="mt-3 text-sm font-medium text-zinc-300">
                  {hasExtractedOnce
                    ? "Không tìm thấy link nào trong bài đăng"
                    : "Chưa có link nào được tách"}
                </p>
                <p className="mt-1 max-w-xs text-xs text-zinc-500">
                  {hasExtractedOnce
                    ? "Hãy kiểm tra lại nội dung gốc xem có chứa URL http:// hoặc https:// không."
                    : "Dán nội dung bài đăng ở Bước 1 rồi bấm nút Tách Link."}
                </p>
              </div>
            ) : (
              <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                {oldLinks.map((item, idx) => {
                  const isEditing = editingId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="group flex items-center gap-2 rounded-lg border border-zinc-800/90 bg-zinc-950/80 px-2.5 py-2 transition-colors hover:border-zinc-700/90"
                    >
                      <span className="flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded bg-zinc-900 px-1.5 font-mono text-[11px] font-medium text-zinc-400 select-none">
                        {idx + 1}
                      </span>

                      {isEditing ? (
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <Input
                            value={editingValue}
                            onChange={(e) => setEditingValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleSaveEditOldLink(item.id);
                              } else if (e.key === "Escape") {
                                setEditingId(null);
                              }
                            }}
                            className="h-8 font-mono text-xs"
                            autoFocus
                            aria-label={`Sửa link cũ thứ ${idx + 1}`}
                          />
                          <Button
                            variant="success"
                            size="icon"
                            onClick={() => handleSaveEditOldLink(item.id)}
                            title="Lưu thay đổi"
                            aria-label="Lưu thay đổi"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setEditingId(null)}
                            title="Hủy"
                            aria-label="Hủy chỉnh sửa"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <span
                            className="min-w-0 flex-1 break-all font-mono text-xs leading-relaxed text-zinc-200"
                            title={item.url}
                          >
                            {item.url}
                          </span>
                          <div className="flex shrink-0 items-center gap-1 opacity-100 sm:opacity-70 sm:group-hover:opacity-100">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleStartEditOldLink(item)}
                              title="Chỉnh sửa link này"
                              aria-label={`Chỉnh sửa link cũ thứ ${idx + 1}`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteOldLink(item.id)}
                              title="Xóa link này (giữ nguyên trong bài gốc)"
                              aria-label={`Xóa link cũ thứ ${idx + 1}`}
                              className="hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section C: Danh sách link mới */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Badge variant="neutral">Bước 3</Badge>
                <CardTitle>Danh sách link mới</CardTitle>
                <Badge
                  variant={
                    newCount === 0
                      ? "neutral"
                      : oldCount > 0 && newCount === oldCount
                        ? "success"
                        : "warning"
                  }
                >
                  {newCount}
                </Badge>
              </div>
              <CardDescription>
                Dán các URL mới, mỗi URL trên một dòng theo đúng thứ tự tương ứng.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleCountNewLinks}>
                <Calculator className="h-3.5 w-3.5" />
                Đếm số link
              </Button>
              {newLinksRaw.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setNewLinksRaw("");
                    setReplaceResult(null);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xóa
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col space-y-2.5">
            <Textarea
              value={newLinksRaw}
              onChange={(e) => {
                setNewLinksRaw(e.target.value);
                setReplaceResult(null);
              }}
              placeholder="Dán danh sách link mới tại đây (mỗi dòng 1 link)...&#10;https://new1.com&#10;https://new2.com&#10;https://new3.com"
              className="min-h-[240px] flex-1 font-mono text-xs leading-6"
              aria-label="Danh sách link mới"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-zinc-500">
                Dòng trống sẽ tự động bỏ qua · Thứ tự được giữ nguyên 100%
              </span>
              {invalidNewLinkCount > 0 && (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Có {invalidNewLinkCount} dòng chưa bắt đầu bằng http(s)://
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Section D & E: Kiểm tra & Xác nhận */}
      <div
        className={cn(
          "flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5",
          canReplace
            ? "border-emerald-500/30 bg-emerald-500/8"
            : oldCount > 0 && (oldCount !== newCount || isContentStale)
              ? "border-rose-500/30 bg-rose-500/8"
              : "border-zinc-800/80 bg-zinc-900/60"
        )}
      >
        <div className="flex items-start gap-3">
          {canReplace ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          ) : oldCount > 0 && (oldCount !== newCount || isContentStale) ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          ) : (
            <ArrowLeftRight className="mt-0.5 h-5 w-5 shrink-0 text-zinc-400" />
          )}

          <div className="space-y-1">
            <p className="text-sm font-semibold text-zinc-100">
              {isContentStale
                ? "Nội dung gốc đã thay đổi sau khi tách link"
                : isCountMatched
                  ? `Số lượng link khớp hoàn toàn (${oldCount} / ${newCount})`
                  : oldCount === 0
                    ? "Chưa sẵn sàng thay thế"
                    : `Số lượng link không khớp (${oldCount} link cũ ≠ ${newCount} link mới)`}
            </p>
            <p className="text-xs leading-relaxed text-zinc-400">
              {isContentStale
                ? "Vui lòng bấm Tách Link lại để đảm bảo vị trí URL trong bài đăng chính xác tuyệt đối."
                : isCountMatched
                  ? "Link cũ thứ 1 → Link mới thứ 1, tiếp tục tuần tự đến hết. Mọi văn bản khác được giữ nguyên."
                  : oldCount === 0
                    ? "Hãy dán bài đăng gốc và bấm Tách Link, sau đó nhập danh sách link mới tương ứng."
                    : newCount < oldCount
                      ? `Bạn đang thiếu ${oldCount - newCount} link mới. Không thể thay thế khi số lượng chưa bằng nhau.`
                      : `Bạn đang thừa ${newCount - oldCount} link mới. Hãy kiểm tra và chỉnh sửa lại danh sách.`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isContentStale && (
            <Button variant="secondary" size="lg" onClick={handleExtractLinks}>
              <RefreshCw className="h-4 w-4" />
              Tách Link lại
            </Button>
          )}
          <Button
            variant={canReplace ? "primary" : "secondary"}
            size="lg"
            onClick={handleReplace}
            disabled={!canReplace}
            className="w-full sm:w-auto"
          >
            {savingResult ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                <ArrowLeftRight className="h-4 w-4" />
                Thay thế Link
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Preview Output Area */}
      {replaceResult && (
        <Card className="border-emerald-500/25">
          <CardHeader>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">Hoàn thành</Badge>
                <CardTitle>Nội dung sau khi thay thế</CardTitle>
                <Badge variant="neutral">
                  {replaceResult.replacements.length} link đã thay
                </Badge>
              </div>
              <CardDescription>
                Kiểm tra lại nội dung và sao chép để đăng ngay. Đã lưu tự động vào Lịch sử tài khoản.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode("content")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    previewMode === "content"
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  Nội dung
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode("mapping")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    previewMode === "mapping"
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  Đối chiếu 1-1
                </button>
              </div>

              <Button variant="success" size="md" onClick={handleCopyResult}>
                {copiedKey === "result-content" ? (
                  <>
                    <Check className="h-4 w-4" />
                    Đã sao chép!
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-4 w-4" />
                    Sao chép nội dung hoàn chỉnh
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {previewMode === "content" ? (
              <div className="space-y-2">
                <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-zinc-800 bg-zinc-950 p-4 font-sans text-sm leading-relaxed text-zinc-100">
                  {replaceResult.content}
                </pre>
                <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <FileText className="h-3.5 w-3.5" />
                  <span>
                    {replaceResult.content.length.toLocaleString("vi-VN")} ký tự ·{" "}
                    {replaceResult.content.split(/\r?\n/).length} dòng
                  </span>
                </div>
              </div>
            ) : (
              <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
                {replaceResult.replacements.map((pair) => (
                  <div
                    key={pair.index}
                    className="grid grid-cols-1 items-center gap-2 rounded-lg border border-zinc-800/90 bg-zinc-950/90 p-3 md:grid-cols-[auto_1fr_auto_1fr]"
                  >
                    <span className="inline-flex h-6 w-7 items-center justify-center rounded bg-zinc-900 font-mono text-[11px] font-medium text-zinc-400">
                      #{pair.index + 1}
                    </span>
                    <span className="break-all font-mono text-xs text-zinc-400 line-through decoration-zinc-600">
                      {pair.oldUrl}
                    </span>
                    <ArrowRight className="hidden h-3.5 w-3.5 text-emerald-400 md:block" />
                    <span className="break-all font-mono text-xs text-emerald-300">
                      {pair.newUrl}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
