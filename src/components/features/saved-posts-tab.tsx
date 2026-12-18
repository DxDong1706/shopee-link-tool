"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ClipboardCopy,
  Clock,
  CloudOff,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { SavedPost, ToastVariant } from "@/types/link-tool";
import { extractUrls } from "@/lib/url-processor";
import { formatVietnameseDateTime } from "@/lib/utils";
import { useCopyFeedback } from "@/hooks/use-copy-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface SavedPostsTabProps {
  posts: SavedPost[];
  onCreatePost: (title: string, content: string) => Promise<SavedPost | null>;
  onUpdatePost: (
    id: string,
    updates: { title: string; content: string }
  ) => Promise<SavedPost | null>;
  onDeletePost: (id: string) => Promise<boolean>;
  onOpenInReplace: (post: SavedPost) => void;
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

export function SavedPostsTab({
  posts,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
  onOpenInReplace,
  onNotify,
}: SavedPostsTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const { copiedKey, copy } = useCopyFeedback();

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (post) =>
        post.title.toLowerCase().includes(q) || post.content.toLowerCase().includes(q)
    );
  }, [posts, searchQuery]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) {
      onNotify("error", "Thiếu thông tin", "Vui lòng nhập đầy đủ tên và nội dung bài viết.");
      return;
    }

    setSubmitting(true);
    try {
      const saved = await onCreatePost(newTitle.trim(), newContent);
      if (saved) {
        setNewTitle("");
        setNewContent("");
        setIsCreating(false);
        onNotify(
          "success",
          saved.pendingSync
            ? "Đã lưu bài viết tạm (chờ đồng bộ)"
            : "Đã lưu bài viết lên đám mây",
          saved.title
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (post: SavedPost) => {
    setEditingId(post.id);
    setEditTitle(post.title);
    setEditContent(post.content);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editTitle.trim() || !editContent.trim()) {
      onNotify("error", "Tên và nội dung bài viết không được để trống.");
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onUpdatePost(id, {
        title: editTitle.trim(),
        content: editContent,
      });
      if (updated) {
        setEditingId(null);
        onNotify(
          "success",
          updated.pendingSync ? "Đã lưu chỉnh sửa tạm (chờ đồng bộ)" : "Đã cập nhật bài viết"
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (post: SavedPost) => {
    const ok = await onDeletePost(post.id);
    if (ok) {
      if (editingId === post.id) {
        setEditingId(null);
      }
      onNotify("info", "Đã xóa bài viết", post.title);
    }
  };

  const handleCopy = async (post: SavedPost) => {
    const ok = await copy(post.content, `saved-${post.id}`);
    if (ok) {
      onNotify("success", "Đã sao chép nội dung bài viết");
    } else {
      onNotify("error", "Không thể sao chép", "Trình duyệt từ chối quyền clipboard.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 sm:text-2xl">
            Bài viết đã lưu
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Lưu sẵn các mẫu bài đăng khuyến mãi hay dùng để mở lại xử lý link nhanh trên mọi thiết bị.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => setIsCreating((prev) => !prev)}
        >
          {isCreating ? (
            <>
              <X className="h-4 w-4" />
              Đóng khung tạo mới
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Lưu bài viết mới
            </>
          )}
        </Button>
      </div>

      {/* Create New Saved Post Form */}
      {isCreating && (
        <Card className="border-orange-500/30">
          <CardHeader>
            <div className="space-y-0.5">
              <CardTitle>Tạo bài viết mẫu mới</CardTitle>
              <CardDescription>
                Đặt tên dễ nhớ và dán nội dung bài đăng Shopee cần lưu trữ.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="saved-post-title" className="block text-xs font-medium text-zinc-300">
                  Tên bài viết
                </label>
                <Input
                  id="saved-post-title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ví dụ: Mẫu bài săn deal 12H khung giờ vàng"
                  maxLength={200}
                  required
                  disabled={submitting}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="saved-post-content"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Nội dung bài viết
                </label>
                <Textarea
                  id="saved-post-content"
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Dán nội dung bài đăng khuyến mãi tại đây..."
                  className="min-h-[180px]"
                  required
                  disabled={submitting}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  variant="ghost"
                  size="md"
                  onClick={() => setIsCreating(false)}
                  disabled={submitting}
                >
                  Hủy
                </Button>
                <Button type="submit" variant="primary" size="md" disabled={submitting}>
                  <Bookmark className="h-4 w-4" />
                  {submitting ? "Đang lưu..." : "Lưu bài viết"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search Bar */}
      {posts.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài viết theo tên hoặc nội dung..."
              className="pl-9"
              aria-label="Tìm bài viết đã lưu"
            />
          </div>
          <p className="text-xs text-zinc-500">
            Hiển thị {filteredPosts.length} / {posts.length} bài viết
          </p>
        </div>
      )}

      {/* List */}
      {posts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 ring-1 ring-zinc-800">
              <Bookmark className="h-5 w-5 text-zinc-500" />
            </div>
            <p className="mt-4 text-sm font-medium text-zinc-200">
              Chưa có bài viết nào được lưu
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500">
              Bạn có thể bấm &ldquo;Lưu bài viết mới&rdquo; ở trên hoặc lưu trực tiếp từ ô Nội dung gốc trong tab Thay Link.
            </p>
          </CardContent>
        </Card>
      ) : filteredPosts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-zinc-400">
            Không tìm thấy bài viết nào khớp với từ khóa &ldquo;{searchQuery}&rdquo;.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredPosts.map((post) => {
            const isEditing = editingId === post.id;
            const linkCount = extractUrls(post.content).length;

            return (
              <Card key={post.id} className="flex flex-col">
                <CardContent className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
                  {isEditing ? (
                    <div className="space-y-3">
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        maxLength={200}
                        placeholder="Tên bài viết"
                        aria-label="Chỉnh sửa tên bài viết"
                      />
                      <Textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="min-h-[160px] text-sm"
                        aria-label="Chỉnh sửa nội dung bài viết"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingId(null)}
                          disabled={submitting}
                        >
                          Hủy
                        </Button>
                        <Button
                          variant="success"
                          size="sm"
                          onClick={() => handleSaveEdit(post.id)}
                          disabled={submitting}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Lưu thay đổi
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <h2 className="truncate text-sm font-semibold text-zinc-100">
                            {post.title}
                          </h2>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3 w-3" />
                              {formatVietnameseDateTime(post.updatedAt)}
                            </span>
                            <Badge variant={linkCount > 0 ? "accent" : "neutral"}>
                              {linkCount} link
                            </Badge>
                            {post.pendingSync && (
                              <Badge variant="warning">
                                <CloudOff className="h-3 w-3" />
                                Chờ đồng bộ
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleStartEdit(post)}
                            title="Sửa tên hoặc nội dung"
                            aria-label="Sửa bài viết"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(post)}
                            title="Xóa bài viết"
                            aria-label="Xóa bài viết"
                            className="hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      <pre className="max-h-40 flex-1 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-zinc-800/80 bg-zinc-950/90 p-3 font-sans text-xs leading-relaxed text-zinc-300">
                        {post.content}
                      </pre>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => onOpenInReplace(post)}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          Mở xử lý link
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleCopy(post)}
                        >
                          {copiedKey === `saved-${post.id}` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              Đã sao chép
                            </>
                          ) : (
                            <>
                              <ClipboardCopy className="h-3.5 w-3.5" />
                              Sao chép nội dung
                            </>
                          )}
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
