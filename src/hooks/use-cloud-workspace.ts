"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type {
  HistoryEntry,
  SavedPost,
  SyncStatus,
  ToastVariant,
  UserProfile,
} from "@/types/link-tool";
import { createClient } from "@/lib/supabase/client";
import {
  loadPendingHistory,
  loadPendingPostOps,
  mergeHistoryLists,
  mergeSavedPosts,
  savePendingHistory,
  savePendingPostOps,
  type PendingSavedPostOp,
} from "@/lib/offline-sync";
import { createClientId } from "@/lib/utils";

function subscribeOnlineStatus(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function getServerOnlineSnapshot(): boolean {
  return true;
}

interface UseCloudWorkspaceOptions {
  initialProfile: UserProfile;
  initialHistory: HistoryEntry[];
  initialSavedPosts: SavedPost[];
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

interface SaveHistoryPayload {
  title: string;
  originalContent: string;
  oldLinks: string[];
  newLinks: string[];
  resultContent: string;
}

export function useCloudWorkspace({
  initialProfile,
  initialHistory,
  initialSavedPosts,
  onNotify,
}: UseCloudWorkspaceOptions) {
  const userId = initialProfile.id;

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [remoteHistory, setRemoteHistory] = useState<HistoryEntry[]>(initialHistory);
  const [remoteSavedPosts, setRemoteSavedPosts] = useState<SavedPost[]>(initialSavedPosts);
  const [pendingHistory, setPendingHistory] = useState<HistoryEntry[]>([]);
  const [pendingPostOps, setPendingPostOps] = useState<PendingSavedPostOp[]>([]);

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
  const [rawSyncStatus, setSyncStatus] = useState<SyncStatus>("synced");
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() => new Date().toISOString());

  const syncStatus: SyncStatus = !isOnline ? "offline" : rawSyncStatus;

  const isSyncingRef = useRef(false);

  // Hydrate offline queue asynchronously after mount so SSR HTML stays identical
  useEffect(() => {
    const timer = setTimeout(() => {
      setPendingHistory(loadPendingHistory(userId));
      setPendingPostOps(loadPendingPostOps(userId));
    }, 0);
    return () => clearTimeout(timer);
  }, [userId]);

  const history = useMemo(
    () => mergeHistoryLists(remoteHistory, pendingHistory),
    [remoteHistory, pendingHistory]
  );

  const savedPosts = useMemo(
    () => mergeSavedPosts(remoteSavedPosts, pendingPostOps),
    [remoteSavedPosts, pendingPostOps]
  );

  const pendingCount = pendingHistory.length + pendingPostOps.length;

  const fetchRemoteData = useCallback(async () => {
    const [histRes, postsRes] = await Promise.all([
      fetch("/api/history", { cache: "no-store" }),
      fetch("/api/saved-posts", { cache: "no-store" }),
    ]);

    if (!histRes.ok || !postsRes.ok) {
      throw new Error("Không thể tải dữ liệu từ máy chủ.");
    }

    const histData = (await histRes.json()) as { items: HistoryEntry[] };
    const postsData = (await postsRes.json()) as { items: SavedPost[] };

    setRemoteHistory(histData.items ?? []);
    setRemoteSavedPosts(postsData.items ?? []);
  }, []);

  const syncNow = useCallback(
    async (options?: { silent?: boolean }) => {
      if (isSyncingRef.current) return;

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setSyncStatus("offline");
        if (!options?.silent) {
          onNotify(
            "info",
            "Đang ngoại tuyến",
            "Dữ liệu của bạn được giữ an toàn trên trình duyệt và sẽ đồng bộ khi có mạng."
          );
        }
        return;
      }

      isSyncingRef.current = true;
      setSyncStatus("syncing");

      try {
        // 1. Flush pending offline history items (append-only, never overwrites cloud rows)
        const queuedHistory = loadPendingHistory(userId);
        const remainingHistory: HistoryEntry[] = [];

        for (const item of queuedHistory) {
          try {
            const res = await fetch("/api/history", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                title: item.title,
                originalContent: item.originalContent,
                oldLinks: item.oldLinks,
                newLinks: item.newLinks,
                resultContent: item.resultContent,
              }),
            });
            if (!res.ok) {
              remainingHistory.push(item);
            }
          } catch {
            remainingHistory.push(item);
          }
        }

        savePendingHistory(userId, remainingHistory);
        setPendingHistory(remainingHistory);

        // 2. Flush pending saved post operations with timestamp conflict protection
        const queuedPosts = loadPendingPostOps(userId);
        const remainingPosts: PendingSavedPostOp[] = [];
        let skippedConflicts = 0;

        for (const op of queuedPosts) {
          try {
            if (op.operation === "create") {
              const res = await fetch("/api/saved-posts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: op.title, content: op.content }),
              });
              if (!res.ok) {
                remainingPosts.push(op);
              }
            } else if (op.operation === "update" && op.targetId) {
              const res = await fetch(`/api/saved-posts/${op.targetId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  title: op.title,
                  content: op.content,
                  clientUpdatedAt: op.updatedAt,
                }),
              });
              if (res.status === 409) {
                // Cloud version is newer — do NOT overwrite newer data with older offline edit
                skippedConflicts += 1;
              } else if (!res.ok) {
                remainingPosts.push(op);
              }
            }
          } catch {
            remainingPosts.push(op);
          }
        }

        savePendingPostOps(userId, remainingPosts);
        setPendingPostOps(remainingPosts);

        // 3. Refresh authoritative cloud state
        await fetchRemoteData();

        const hasRemaining = remainingHistory.length > 0 || remainingPosts.length > 0;
        setSyncStatus(hasRemaining ? "error" : "synced");
        setLastSyncedAt(new Date().toISOString());

        if (!options?.silent) {
          if (skippedConflicts > 0) {
            onNotify(
              "info",
              "Đã đồng bộ dữ liệu",
              `Đã giữ lại ${skippedConflicts} bản mới hơn trên máy chủ để tránh ghi đè.`
            );
          } else if (hasRemaining) {
            onNotify("error", "Một số mục chưa đồng bộ được", "Hãy thử bấm Đồng bộ lại.");
          } else {
            onNotify("success", "Đã đồng bộ thành công với Supabase");
          }
        }
      } catch {
        const onlineNow = typeof navigator !== "undefined" ? navigator.onLine : true;
        setSyncStatus(onlineNow ? "error" : "offline");
        if (!options?.silent) {
          onNotify(
            "error",
            "Lỗi đồng bộ dữ liệu",
            "Không thể kết nối máy chủ. Bản nháp cục bộ của bạn vẫn an toàn."
          );
        }
      } finally {
        isSyncingRef.current = false;
      }
    },
    [fetchRemoteData, onNotify, userId]
  );

  // Monitor browser online/offline & window focus for multi-device freshness
  useEffect(() => {
    const handleOnline = () => {
      void syncNow({ silent: true });
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void syncNow({ silent: true });
      }
    };

    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [syncNow]);

  // Realtime subscription so changes on Device 1 immediately appear on Device 2
  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    try {
      const supabase = createClient();
      channel = supabase
        .channel(`workspace-sync-${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "processing_history",
            filter: `user_id=eq.${userId}`,
          },
          () => {
            void fetchRemoteData().then(() => {
              setLastSyncedAt(new Date().toISOString());
              setSyncStatus("synced");
            });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "saved_posts",
            filter: `user_id=eq.${userId}`,
          },
          () => {
            void fetchRemoteData().then(() => {
              setLastSyncedAt(new Date().toISOString());
              setSyncStatus("synced");
            });
          }
        )
        .subscribe();

      return () => {
        if (channel) {
          void supabase.removeChannel(channel);
        }
      };
    } catch {
      return undefined;
    }
  }, [fetchRemoteData, userId]);

  const saveHistoryItem = useCallback(
    async (payload: SaveHistoryPayload): Promise<HistoryEntry> => {
      const fallbackTitle =
        payload.title.trim() ||
        payload.originalContent
          .split(/\r?\n/)
          .map((line) => line.trim())
          .find(Boolean)
          ?.slice(0, 80) ||
        "Phiên xử lý link";

      const queueOffline = (): HistoryEntry => {
        const localItem: HistoryEntry = {
          id: createClientId("local_hist"),
          userId,
          title: fallbackTitle,
          originalContent: payload.originalContent,
          oldLinks: payload.oldLinks,
          newLinks: payload.newLinks,
          resultContent: payload.resultContent,
          createdAt: new Date().toISOString(),
          pendingSync: true,
        };
        const updatedQueue = [localItem, ...loadPendingHistory(userId)];
        savePendingHistory(userId, updatedQueue);
        setPendingHistory(updatedQueue);
        setSyncStatus(navigator.onLine ? "error" : "offline");
        return localItem;
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return queueOffline();
      }

      setSyncStatus("syncing");
      try {
        const res = await fetch("/api/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            title: fallbackTitle,
          }),
        });

        if (!res.ok) {
          throw new Error("Failed to save history");
        }

        const data = (await res.json()) as { item: HistoryEntry };
        setRemoteHistory((prev) => [
          data.item,
          ...prev.filter((item) => item.id !== data.item.id),
        ]);
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
        return data.item;
      } catch {
        return queueOffline();
      }
    },
    [userId]
  );

  const deleteHistoryItems = useCallback(
    async (ids: string[]): Promise<boolean> => {
      if (ids.length === 0) return true;

      const localIds = ids.filter((id) => id.startsWith("local_"));
      const cloudIds = ids.filter((id) => !id.startsWith("local_"));

      if (localIds.length > 0) {
        const localSet = new Set(localIds);
        const nextLocal = loadPendingHistory(userId).filter((item) => !localSet.has(item.id));
        savePendingHistory(userId, nextLocal);
        setPendingHistory(nextLocal);
      }

      if (cloudIds.length === 0) return true;

      setSyncStatus("syncing");
      try {
        const res = await fetch("/api/history", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: cloudIds }),
        });

        if (!res.ok) {
          throw new Error("Không thể xóa lịch sử trên máy chủ.");
        }

        const cloudSet = new Set(cloudIds);
        setRemoteHistory((prev) => prev.filter((item) => !cloudSet.has(item.id)));
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
        return true;
      } catch {
        setSyncStatus(navigator.onLine ? "error" : "offline");
        onNotify(
          "error",
          "Không thể xóa trên máy chủ",
          "Vui lòng kiểm tra kết nối Internet và thử lại."
        );
        return false;
      }
    },
    [onNotify, userId]
  );

  const clearAllHistory = useCallback(async (): Promise<boolean> => {
    savePendingHistory(userId, []);
    setPendingHistory([]);

    setSyncStatus("syncing");
    try {
      const res = await fetch("/api/history", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteAll: true }),
      });

      if (!res.ok) {
        throw new Error("Không thể xóa toàn bộ lịch sử.");
      }

      setRemoteHistory([]);
      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
      return true;
    } catch {
      setSyncStatus(navigator.onLine ? "error" : "offline");
      onNotify("error", "Không thể xóa toàn bộ lịch sử", "Vui lòng kiểm tra kết nối mạng.");
      return false;
    }
  }, [onNotify, userId]);

  const createSavedPost = useCallback(
    async (title: string, content: string): Promise<SavedPost | null> => {
      const trimmedTitle = title.trim();
      if (!trimmedTitle || !content.trim()) return null;

      const queueOffline = (): SavedPost => {
        const now = new Date().toISOString();
        const op: PendingSavedPostOp = {
          id: createClientId("local_post"),
          operation: "create",
          title: trimmedTitle,
          content,
          updatedAt: now,
        };
        const updatedOps = [op, ...loadPendingPostOps(userId)];
        savePendingPostOps(userId, updatedOps);
        setPendingPostOps(updatedOps);
        setSyncStatus(navigator.onLine ? "error" : "offline");
        return {
          id: op.id,
          userId,
          title: op.title,
          content: op.content,
          createdAt: now,
          updatedAt: now,
          pendingSync: true,
        };
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return queueOffline();
      }

      setSyncStatus("syncing");
      try {
        const res = await fetch("/api/saved-posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmedTitle, content }),
        });

        if (!res.ok) throw new Error("Save failed");
        const data = (await res.json()) as { item: SavedPost };
        setRemoteSavedPosts((prev) => [
          data.item,
          ...prev.filter((item) => item.id !== data.item.id),
        ]);
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
        return data.item;
      } catch {
        return queueOffline();
      }
    },
    [userId]
  );

  const updateSavedPost = useCallback(
    async (
      id: string,
      updates: { title: string; content: string }
    ): Promise<SavedPost | null> => {
      const trimmedTitle = updates.title.trim();
      if (!trimmedTitle || !updates.content.trim()) return null;

      if (id.startsWith("local_")) {
        const now = new Date().toISOString();
        const updatedOps = loadPendingPostOps(userId).map((op) =>
          op.id === id
            ? { ...op, title: trimmedTitle, content: updates.content, updatedAt: now }
            : op
        );
        savePendingPostOps(userId, updatedOps);
        setPendingPostOps(updatedOps);
        return {
          id,
          userId,
          title: trimmedTitle,
          content: updates.content,
          createdAt: now,
          updatedAt: now,
          pendingSync: true,
        };
      }

      const queueUpdateOffline = (): SavedPost => {
        const now = new Date().toISOString();
        const filtered = loadPendingPostOps(userId).filter(
          (op) => !(op.operation === "update" && op.targetId === id)
        );
        const op: PendingSavedPostOp = {
          id: createClientId("local_upd"),
          operation: "update",
          targetId: id,
          title: trimmedTitle,
          content: updates.content,
          updatedAt: now,
        };
        const updatedOps = [op, ...filtered];
        savePendingPostOps(userId, updatedOps);
        setPendingPostOps(updatedOps);
        setSyncStatus(navigator.onLine ? "error" : "offline");
        return {
          id,
          userId,
          title: trimmedTitle,
          content: updates.content,
          createdAt: now,
          updatedAt: now,
          pendingSync: true,
        };
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return queueUpdateOffline();
      }

      setSyncStatus("syncing");
      try {
        const res = await fetch(`/api/saved-posts/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmedTitle, content: updates.content }),
        });

        if (!res.ok) throw new Error("Update failed");
        const data = (await res.json()) as { item: SavedPost };
        setRemoteSavedPosts((prev) =>
          prev.map((item) => (item.id === id ? data.item : item))
        );
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
        return data.item;
      } catch {
        return queueUpdateOffline();
      }
    },
    [userId]
  );

  const deleteSavedPost = useCallback(
    async (id: string): Promise<boolean> => {
      if (id.startsWith("local_")) {
        const nextOps = loadPendingPostOps(userId).filter((op) => op.id !== id);
        savePendingPostOps(userId, nextOps);
        setPendingPostOps(nextOps);
        return true;
      }

      setSyncStatus("syncing");
      try {
        const res = await fetch(`/api/saved-posts/${id}`, {
          method: "DELETE",
        });

        if (!res.ok) throw new Error("Delete failed");

        setRemoteSavedPosts((prev) => prev.filter((item) => item.id !== id));
        const nextOps = loadPendingPostOps(userId).filter((op) => op.targetId !== id);
        savePendingPostOps(userId, nextOps);
        setPendingPostOps(nextOps);

        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
        return true;
      } catch {
        setSyncStatus(navigator.onLine ? "error" : "offline");
        onNotify("error", "Không thể xóa bài viết", "Vui lòng kiểm tra kết nối mạng.");
        return false;
      }
    },
    [onNotify, userId]
  );

  const updateDisplayName = useCallback(
    async (displayName: string): Promise<boolean> => {
      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ displayName }),
        });

        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          onNotify("error", "Cập nhật thất bại", err.error || "Không thể lưu tên hiển thị.");
          return false;
        }

        const data = (await res.json()) as { profile: UserProfile };
        setProfile(data.profile);
        onNotify("success", "Đã cập nhật tên hiển thị");
        return true;
      } catch {
        onNotify("error", "Lỗi kết nối", "Không thể cập nhật thông tin tài khoản lúc này.");
        return false;
      }
    },
    [onNotify]
  );

  return {
    profile,
    history,
    savedPosts,
    isOnline,
    syncStatus,
    lastSyncedAt,
    pendingCount,
    syncNow,
    saveHistoryItem,
    deleteHistoryItems,
    clearAllHistory,
    createSavedPost,
    updateSavedPost,
    deleteSavedPost,
    updateDisplayName,
  };
}
