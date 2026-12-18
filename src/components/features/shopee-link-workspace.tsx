"use client";

import { useState } from "react";
import type { AppTab } from "@/types/link-tool";
import { useHistory } from "@/hooks/use-history";
import { useToast } from "@/hooks/use-toast";
import { AppShell } from "@/components/layout/app-shell";
import { ReplaceLinksTab } from "@/components/features/replace-links-tab";
import { ExtractLinksTab } from "@/components/features/extract-links-tab";
import { HistoryTab } from "@/components/features/history-tab";
import { ToastStack } from "@/components/ui/toast-stack";

export function ShopeeLinkWorkspace() {
  const [activeTab, setActiveTab] = useState<AppTab>("replace");
  const { entries, isLoaded, saveEntry, deleteEntry, clearAll } = useHistory();
  const { toasts, pushToast, dismissToast } = useToast();

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onTabChange={setActiveTab}
        historyCount={entries.length}
      >
        {/* Keep each tab mounted so switching tabs preserves user input without interference */}
        <section
          aria-label="Thay thế liên kết"
          className={activeTab === "replace" ? "block" : "hidden"}
        >
          <ReplaceLinksTab onSaveHistory={saveEntry} onNotify={pushToast} />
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
            entries={entries}
            isLoaded={isLoaded}
            onDeleteEntry={deleteEntry}
            onClearAll={clearAll}
            onNotify={pushToast}
          />
        </section>
      </AppShell>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
