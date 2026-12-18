export interface ExtractedLink {
  id: string;
  url: string;
  originalUrl: string;
  start: number;
  end: number;
}

export interface ReplacementPair {
  index: number;
  oldUrl: string;
  newUrl: string;
}

export interface ReplaceResult {
  content: string;
  replacements: ReplacementPair[];
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: string;
  userId?: string;
  title: string;
  createdAt: string;
  originalContent: string;
  oldLinks: string[];
  newLinks: string[];
  resultContent: string;
  pendingSync?: boolean;
}

export interface SavedPost {
  id: string;
  userId?: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  pendingSync?: boolean;
}

export interface ReplaceDraft {
  title: string;
  originalContent: string;
  newLinksRaw: string;
  updatedAt: string;
}

export type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "error";

export type AppTab = "replace" | "extract" | "history" | "saved" | "account";

export type ToastVariant = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}
