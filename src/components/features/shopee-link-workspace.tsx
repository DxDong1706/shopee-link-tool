"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type {
  AppTab,
  HistoryEntry,
  SavedPost,
  UserProfile,
} from "@/types/link-tool";
import { formatLinksForClipboard } from "@/lib/url-processor";
import { useCloudWorkspace } from "@/hooks/use-cloud-workspace";
import { useToast } from "@/hooks/use-toast";
import { AppShell } from "@/components/layout/app-shell";
import {
  ReplaceLinksTab,
  type ReplaceLoadRequest,
} from "@/components/features/replace-links-tab";
import { ExtractLinksTab } from "@/components/features/extract-links-tab";
import { HistoryTab } from "@/components/features/history-tab";
import { SavedPostsTab } from "@/components/features/saved-posts-tab";
import { AccountSettingsTab } from "@/components/features/account-settings-tab";
import { ToastStack } from "@/components/ui/toast-stack";

interface ShopeeLinkWorkspaceProps {
  initialProfile: UserProfile;
  initialHistory: HistoryEntry[];
  initialSavedPosts: SavedPost[];
}

export function ShopeeLinkWorkspace({
  initialProfile,
  initialHistory,
  initialSavedPosts,
}: ShopeeLinkWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AppTab>("replace");
  const [loadRequest, setLoadRequest] = useState<ReplaceLoadRequest | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const { toasts, pushToast, dismissToast } = useToast();

  const {
    profile,
    history,
    savedPosts,
    syncStatus,
    pendingCount,
    syncNow,
    saveHistoryItem,
    deleteHistoryItems,
    clearAllHistory,
    createSavedPost,
    updateSavedPost,
    deleteSavedPost,
    updateDisplayName,
  } = useCloudWorkspace({
    initialProfile,
    initialHistory,
    initialSavedPosts,
    onNotify: pushToast,
  });

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await fetch("/auth/signout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      pushToast("error", "Không thể đăng xuất lúc này");
      setSigningOut(false);
    }
  }, [pushToast, router]);

  const handleReopenHistorySession = useCallback(
    (entry: HistoryEntry) => {
      setLoadRequest({
        nonce: Date.now(),
        title: entry.title,
        originalContent: entry.originalContent,
        newLinksRaw: formatLinksForClipboard(entry.newLinks),
      });
      setActiveTab("replace");
      pushToast(
        "info",
        "Đã mở lại phiên xử lý",
        "Bạn có thể chỉnh sửa link mới và chạy thay thế lại."
      );
    },
    [pushToast]
  );

  const handleOpenSavedPost = useCallback(
    (post: SavedPost) => {
      setLoadRequest({
        nonce: Date.now(),
        title: post.title,
        originalContent: post.content,
        newLinksRaw: "",
      });
      setActiveTab("replace");
      pushToast(
        "info",
        "Đã mở bài viết mẫu",
        "Các link cũ trong bài đã được tách tự động."
      );
    },
    [pushToast]
  );

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onTabChange={setActiveTab}
        profile={profile}
        historyCount={history.length}
        savedPostsCount={savedPosts.length}
        syncStatus={syncStatus}
        pendingCount={pendingCount}
        onSyncNow={() => void syncNow()}
        onSignOut={() => void handleSignOut()}
        signingOut={signingOut}
      >
        <section
          aria-label="Thay thế liên kết"
          className={activeTab === "replace" ? "block" : "hidden"}
        >
          <ReplaceLinksTab
            userId={profile.id}
            loadRequest={loadRequest}
            onSaveHistory={saveHistoryItem}
            onSaveAsPost={createSavedPost}
            onNotify={pushToast}
          />
        </section>

        <section
          aria-label="Tách liên kết độc lập"
          className={activeTab === "extract" ? "block" : "hidden"}
        >
          <ExtractLinksTab onNotify={pushToast} />
        </section>

        <section
          aria-label="Lịch sử xử lý"
          className={activeTab === "history" ? "block" : "hidden"}
        >
          <HistoryTab
            entries={history}
            syncStatus={syncStatus}
            onSyncNow={() => void syncNow()}
            onDeleteEntries={deleteHistoryItems}
            onClearAll={clearAllHistory}
            onReopenSession={handleReopenHistorySession}
            onNotify={pushToast}
          />
        </section>

        <section
          aria-label="Bài viết đã lưu"
          className={activeTab === "saved" ? "block" : "hidden"}
        >
          <SavedPostsTab
            posts={savedPosts}
            onCreatePost={createSavedPost}
            onUpdatePost={updateSavedPost}
            onDeletePost={deleteSavedPost}
            onOpenInReplace={handleOpenSavedPost}
            onNotify={pushToast}
          />
        </section>

        <section
          aria-label="Cài đặt tài khoản"
          className={activeTab === "account" ? "block" : "hidden"}
        >
          <AccountSettingsTab
            profile={profile}
            historyCount={history.length}
            savedPostsCount={savedPosts.length}
            onUpdateDisplayName={updateDisplayName}
            onSignOut={() => void handleSignOut()}
            signingOut={signingOut}
            onNotify={pushToast}
          />
        </section>
      </AppShell>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
