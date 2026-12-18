"use client";

import { useMemo, useState } from "react";
import { Check, ClipboardCopy, Link2, Trash2 } from "lucide-react";
import type { ToastVariant } from "@/types/link-tool";
import { extractUrls, formatLinksForClipboard } from "@/lib/url-processor";
import { useCopyFeedback } from "@/hooks/use-copy-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

interface ExtractLinksTabProps {
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

export function ExtractLinksTab({ onNotify }: ExtractLinksTabProps) {
  const [sourceText, setSourceText] = useState("");
  const { copiedKey, copy } = useCopyFeedback();

  const extractedUrls = useMemo(() => extractUrls(sourceText), [sourceText]);
  const formattedOutput = useMemo(
    () => formatLinksForClipboard(extractedUrls),
    [extractedUrls]
  );

  const handleCopyAll = async () => {
    if (!formattedOutput) {
      onNotify("error", "Không có URL nào để sao chép");
      return;
    }

    const ok = await copy(formattedOutput, "extract-all");
    if (ok) {
      onNotify(
        "success",
        `Đã sao chép ${extractedUrls.length} link`,
        "Mỗi URL trên một dòng riêng, giữ đúng thứ tự xuất hiện."
      );
    } else {
      onNotify("error", "Không thể sao chép", "Trình duyệt chặn quyền truy cập clipboard.");
    }
  };

  const handleClear = () => {
    setSourceText("");
    onNotify("info", "Đã xóa toàn bộ nội dung");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 sm:text-2xl">
            Tách Link độc lập
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Dán bất kỳ đoạn văn bản nào để tự động trích xuất toàn bộ URL theo đúng thứ tự xuất hiện.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={extractedUrls.length > 0 ? "accent" : "neutral"} className="px-2.5 py-1">
            Tổng link tìm được: {extractedUrls.length}
          </Badge>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Input */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="space-y-0.5">
              <CardTitle>Văn bản đầu vào</CardTitle>
              <CardDescription>
                Hỗ trợ mọi đoạn văn bản, bài đăng nhiều dòng, tiếng Việt và emoji.
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClear}
              disabled={!sourceText}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa nội dung
            </Button>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col space-y-2.5">
            <Textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Dán đoạn văn bản chứa link vào đây...&#10;Hệ thống sẽ tự động trích xuất ngay lập tức."
              className="min-h-[300px] flex-1 text-sm"
              aria-label="Văn bản cần tách link"
            />
            <p className="text-xs text-zinc-500">
              {sourceText.length.toLocaleString("vi-VN")} ký tự · Tự động nhận diện HTTP &amp; HTTPS
            </p>
          </CardContent>
        </Card>

        {/* Extracted List */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <CardTitle>Danh sách URL đã tách</CardTitle>
                <Badge variant={extractedUrls.length > 0 ? "success" : "neutral"}>
                  {extractedUrls.length} link
                </Badge>
              </div>
              <CardDescription>
                Mỗi URL nằm trên một dòng riêng, không đánh số, sẵn sàng sao chép.
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleCopyAll}
              disabled={extractedUrls.length === 0}
            >
              {copiedKey === "extract-all" ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Đã sao chép
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Sao chép tất cả
                </>
              )}
            </Button>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            {extractedUrls.length === 0 ? (
              <div className="flex min-h-[300px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 px-6 text-center">
                <Link2 className="h-8 w-8 text-zinc-600" />
                <p className="mt-3 text-sm font-medium text-zinc-300">
                  {sourceText.trim()
                    ? "Không tìm thấy đường dẫn hợp lệ"
                    : "Chưa có dữ liệu đầu vào"}
                </p>
                <p className="mt-1 max-w-xs text-xs text-zinc-500">
                  {sourceText.trim()
                    ? "Đoạn văn bản hiện tại không chứa URL bắt đầu bằng http:// hoặc https://."
                    : "Dán văn bản ở khung bên trái để xem toàn bộ URL được tách ra tại đây."}
                </p>
              </div>
            ) : (
              <div className="flex flex-1 flex-col space-y-2.5">
                <Textarea
                  readOnly
                  value={formattedOutput}
                  className="min-h-[300px] flex-1 font-mono text-xs leading-6 text-zinc-100"
                  aria-label="Kết quả danh sách URL đã tách"
                />
                <p className="text-xs text-zinc-500">
                  Chức năng này hoạt động hoàn toàn độc lập với tab Thay Link.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
