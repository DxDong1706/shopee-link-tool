import type { Database } from "@/types/database";
import type { HistoryEntry, SavedPost, UserProfile } from "@/types/link-tool";

type HistoryRow = Database["public"]["Tables"]["processing_history"]["Row"];
type SavedPostRow = Database["public"]["Tables"]["saved_posts"]["Row"];
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function mapHistoryRow(row: HistoryRow): HistoryEntry {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    originalContent: row.original_content,
    oldLinks: toStringArray(row.old_links),
    newLinks: toStringArray(row.new_links),
    resultContent: row.result_content,
    createdAt: row.created_at,
    pendingSync: false,
  };
}

export function mapSavedPostRow(row: SavedPostRow): SavedPost {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    pendingSync: false,
  };
}

export function mapProfileRow(row: ProfileRow | null, user: { id: string; email?: string; created_at?: string }): UserProfile {
  const fallbackName = user.email ? user.email.split("@")[0] : "Người dùng";
  return {
    id: user.id,
    email: user.email ?? "",
    displayName: row?.display_name || fallbackName,
    createdAt: row?.created_at ?? user.created_at ?? new Date().toISOString(),
    updatedAt: row?.updated_at ?? user.created_at ?? new Date().toISOString(),
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}
