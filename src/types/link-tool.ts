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

export interface HistoryEntry {
  id: string;
  createdAt: string;
  originalContent: string;
  oldLinks: string[];
  newLinks: string[];
  resultContent: string;
}

export type AppTab = "replace" | "extract" | "history";

export type ToastVariant = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}
