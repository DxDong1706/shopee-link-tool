import type { HistoryEntry, ReplaceDraft, SavedPost } from "@/types/link-tool";

const DRAFT_KEY_PREFIX = "shopee_link_tool:draft:v1:";
const PENDING_HISTORY_KEY_PREFIX = "shopee_link_tool:pending_history:v1:";
const PENDING_POSTS_KEY_PREFIX = "shopee_link_tool:pending_posts:v1:";

export interface PendingSavedPostOp {
  id: string;
  operation: "create" | "update";
  targetId?: string;
  title: string;
  content: string;
  updatedAt: string;
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadDraft(userId: string): ReplaceDraft | null {
  if (!canUseStorage() || !userId) return null;
  try {
    const raw = window.localStorage.getItem(`${DRAFT_KEY_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ReplaceDraft>;
    if (
      typeof parsed.originalContent === "string" &&
      typeof parsed.newLinksRaw === "string" &&
      typeof parsed.updatedAt === "string"
    ) {
      return {
        title: typeof parsed.title === "string" ? parsed.title : "",
        originalContent: parsed.originalContent,
        newLinksRaw: parsed.newLinksRaw,
        updatedAt: parsed.updatedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDraft(userId: string, draft: ReplaceDraft): void {
  if (!canUseStorage() || !userId) return;
  try {
    window.localStorage.setItem(`${DRAFT_KEY_PREFIX}${userId}`, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearDraft(userId: string): void {
  if (!canUseStorage() || !userId) return;
  try {
    window.localStorage.removeItem(`${DRAFT_KEY_PREFIX}${userId}`);
  } catch {
    // Ignore
  }
}

export function loadPendingHistory(userId: string): HistoryEntry[] {
  if (!canUseStorage() || !userId) return [];
  try {
    const raw = window.localStorage.getItem(`${PENDING_HISTORY_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function savePendingHistory(userId: string, items: HistoryEntry[]): void {
  if (!canUseStorage() || !userId) return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(`${PENDING_HISTORY_KEY_PREFIX}${userId}`);
    } else {
      window.localStorage.setItem(
        `${PENDING_HISTORY_KEY_PREFIX}${userId}`,
        JSON.stringify(items.slice(0, 50))
      );
    }
  } catch {
    // Ignore quota errors
  }
}

export function loadPendingPostOps(userId: string): PendingSavedPostOp[] {
  if (!canUseStorage() || !userId) return [];
  try {
    const raw = window.localStorage.getItem(`${PENDING_POSTS_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingSavedPostOp[]) : [];
  } catch {
    return [];
  }
}

export function savePendingPostOps(userId: string, ops: PendingSavedPostOp[]): void {
  if (!canUseStorage() || !userId) return;
  try {
    if (ops.length === 0) {
      window.localStorage.removeItem(`${PENDING_POSTS_KEY_PREFIX}${userId}`);
    } else {
      window.localStorage.setItem(
        `${PENDING_POSTS_KEY_PREFIX}${userId}`,
        JSON.stringify(ops.slice(0, 50))
      );
    }
  } catch {
    // Ignore quota errors
  }
}

/**
 * Pure conflict-resolution helper:
 * Only allows a pending offline update to overwrite a cloud record if the offline edit
 * has a strictly newer timestamp than the remote record, preventing stale overwrites.
 */
export function shouldApplyOfflineUpdate(
  pendingUpdatedAt: string,
  remoteUpdatedAt: string
): boolean {
  const pendingTime = Date.parse(pendingUpdatedAt);
  const remoteTime = Date.parse(remoteUpdatedAt);
  if (Number.isNaN(pendingTime)) return false;
  if (Number.isNaN(remoteTime)) return true;
  return pendingTime > remoteTime;
}

/**
 * Merges server history with unsynced local offline items without losing newer server records.
 */
export function mergeHistoryLists(
  remoteItems: HistoryEntry[],
  pendingItems: HistoryEntry[]
): HistoryEntry[] {
  const remoteIds = new Set(remoteItems.map((item) => item.id));
  const unsynced = pendingItems
    .filter((item) => !remoteIds.has(item.id))
    .map((item) => ({ ...item, pendingSync: true }));

  return [...unsynced, ...remoteItems].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
  );
}

/**
 * Merges server saved posts with pending offline creates/updates while respecting newer timestamps.
 */
export function mergeSavedPosts(
  remotePosts: SavedPost[],
  pendingOps: PendingSavedPostOp[]
): SavedPost[] {
  const map = new Map<string, SavedPost>();
  for (const post of remotePosts) {
    map.set(post.id, post);
  }

  for (const op of pendingOps) {
    if (op.operation === "create") {
      map.set(op.id, {
        id: op.id,
        title: op.title,
        content: op.content,
        createdAt: op.updatedAt,
        updatedAt: op.updatedAt,
        pendingSync: true,
      });
    } else if (op.operation === "update" && op.targetId) {
      const existing = map.get(op.targetId);
      if (existing && shouldApplyOfflineUpdate(op.updatedAt, existing.updatedAt)) {
        map.set(op.targetId, {
          ...existing,
          title: op.title,
          content: op.content,
          updatedAt: op.updatedAt,
          pendingSync: true,
        });
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
  );
}
