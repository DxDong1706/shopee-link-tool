import { describe, expect, it } from "vitest";
import {
  mergeHistoryLists,
  mergeSavedPosts,
  shouldApplyOfflineUpdate,
  type PendingSavedPostOp,
} from "@/lib/offline-sync";
import type { HistoryEntry, SavedPost } from "@/types/link-tool";

describe("offline-sync", () => {
  it("prevents stale offline edits from overwriting newer server data", () => {
    expect(
      shouldApplyOfflineUpdate("2026-12-18T10:00:00.000Z", "2026-12-18T10:05:00.000Z")
    ).toBe(false);

    expect(
      shouldApplyOfflineUpdate("2026-12-18T10:05:00.000Z", "2026-12-18T10:05:00.000Z")
    ).toBe(false);

    expect(
      shouldApplyOfflineUpdate("2026-12-18T10:06:00.000Z", "2026-12-18T10:05:00.000Z")
    ).toBe(true);
  });

  it("merges remote and pending history sorted newest-first without duplicates", () => {
    const remote: HistoryEntry[] = [
      {
        id: "uuid-1",
        title: "Phiên 1",
        createdAt: "2026-12-18T09:00:00.000Z",
        originalContent: "A https://old.com",
        oldLinks: ["https://old.com"],
        newLinks: ["https://new.com"],
        resultContent: "A https://new.com",
      },
    ];
    const pending: HistoryEntry[] = [
      {
        id: "local_hist_1",
        title: "Phiên ngoại tuyến",
        createdAt: "2026-12-18T10:00:00.000Z",
        originalContent: "B https://old2.com",
        oldLinks: ["https://old2.com"],
        newLinks: ["https://new2.com"],
        resultContent: "B https://new2.com",
      },
    ];

    const merged = mergeHistoryLists(remote, pending);
    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe("local_hist_1");
    expect(merged[0].pendingSync).toBe(true);
    expect(merged[1].id).toBe("uuid-1");
  });

  it("merges saved posts while ignoring older offline updates", () => {
    const remote: SavedPost[] = [
      {
        id: "post-1",
        title: "Bản mới nhất từ điện thoại",
        content: "Nội dung mới",
        createdAt: "2026-12-18T08:00:00.000Z",
        updatedAt: "2026-12-18T11:00:00.000Z",
      },
    ];
    const staleUpdate: PendingSavedPostOp[] = [
      {
        id: "op-1",
        operation: "update",
        targetId: "post-1",
        title: "Bản cũ hơn khi mất mạng",
        content: "Nội dung cũ",
        updatedAt: "2026-12-18T10:30:00.000Z",
      },
    ];

    const merged = mergeSavedPosts(remote, staleUpdate);
    expect(merged).toHaveLength(1);
    expect(merged[0].title).toBe("Bản mới nhất từ điện thoại");
    expect(merged[0].pendingSync).toBeUndefined();
  });
});
