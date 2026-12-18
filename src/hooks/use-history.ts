"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { HistoryEntry } from "@/types/link-tool";
import {
  addHistoryEntry,
  clearHistoryStorage,
  loadHistory,
  removeHistoryEntry,
} from "@/lib/history-storage";
import { createClientId } from "@/lib/utils";

interface SaveHistoryInput {
  originalContent: string;
  oldLinks: string[];
  newLinks: string[];
  resultContent: string;
}

const EMPTY_HISTORY: HistoryEntry[] = [];
const listeners = new Set<() => void>();
let cachedSnapshot: HistoryEntry[] | null = null;

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribeHistory(onStoreChange: () => void) {
  listeners.add(onStoreChange);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith("shopee_link_tool:history")) {
      cachedSnapshot = loadHistory();
      onStoreChange();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    listeners.delete(onStoreChange);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getClientSnapshot(): HistoryEntry[] {
  if (cachedSnapshot === null) {
    cachedSnapshot = loadHistory();
  }
  return cachedSnapshot;
}

function getServerSnapshot(): HistoryEntry[] {
  return EMPTY_HISTORY;
}

const subscribeHydration = () => () => {};

export function useHistory() {
  const entries = useSyncExternalStore(
    subscribeHistory,
    getClientSnapshot,
    getServerSnapshot
  );
  const isLoaded = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );

  const saveEntry = useCallback((input: SaveHistoryInput): HistoryEntry => {
    const newEntry: HistoryEntry = {
      id: createClientId("hist"),
      createdAt: new Date().toISOString(),
      originalContent: input.originalContent,
      oldLinks: input.oldLinks,
      newLinks: input.newLinks,
      resultContent: input.resultContent,
    };

    cachedSnapshot = addHistoryEntry(newEntry);
    notifyListeners();
    return newEntry;
  }, []);

  const deleteEntry = useCallback((id: string) => {
    cachedSnapshot = removeHistoryEntry(id);
    notifyListeners();
  }, []);

  const clearAll = useCallback(() => {
    clearHistoryStorage();
    cachedSnapshot = [];
    notifyListeners();
  }, []);

  return {
    entries,
    isLoaded,
    saveEntry,
    deleteEntry,
    clearAll,
  };
}
