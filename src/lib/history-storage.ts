import type { HistoryEntry } from "@/types/link-tool";

const STORAGE_KEY = "shopee_link_tool:history:v1";
const MAX_HISTORY_ITEMS = 100;

interface StoredHistoryPayload {
  version: 1;
  items: HistoryEntry[];
}

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function isValidEntry(item: unknown): item is HistoryEntry {
  if (!item || typeof item !== "object") return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.createdAt === "string" &&
    typeof candidate.originalContent === "string" &&
    typeof candidate.resultContent === "string" &&
    Array.isArray(candidate.oldLinks) &&
    Array.isArray(candidate.newLinks)
  );
}

export function loadHistory(): HistoryEntry[] {
  if (!isBrowser()) return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return [];

    const payload = parsed as Partial<StoredHistoryPayload>;
    if (payload.version !== 1 || !Array.isArray(payload.items)) {
      return [];
    }

    return payload.items.filter(isValidEntry);
  } catch {
    return [];
  }
}

export function persistHistory(items: HistoryEntry[]): boolean {
  if (!isBrowser()) return false;

  const trimmed = items.slice(0, MAX_HISTORY_ITEMS);
  const payload: StoredHistoryPayload = {
    version: 1,
    items: trimmed,
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    // Retry with fewer entries if localStorage quota is nearly full
    try {
      const reduced: StoredHistoryPayload = {
        version: 1,
        items: trimmed.slice(0, 25),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reduced));
      return true;
    } catch {
      return false;
    }
  }
}

export function addHistoryEntry(entry: HistoryEntry): HistoryEntry[] {
  const current = loadHistory();
  const next = [entry, ...current].slice(0, MAX_HISTORY_ITEMS);
  persistHistory(next);
  return next;
}

export function removeHistoryEntry(id: string): HistoryEntry[] {
  const current = loadHistory();
  const next = current.filter((item) => item.id !== id);
  persistHistory(next);
  return next;
}

export function clearHistoryStorage(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
