"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/provider";
import { hasUnsavedChanges, subscribeSaveState } from "@/lib/browser-storage";
import { Notice } from "@/components/ui/notice";

/** Browser version: visible as long as the last changes could not be written to the browser storage. */
export function SaveWarning() {
  const { t } = useI18n();
  const unsaved = useSyncExternalStore(subscribeSaveState, hasUnsavedChanges, () => false);
  if (!unsaved) return null;
  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 pt-4 sm:px-6" data-testid="save-warning">
      <Notice tone="error" title={t("storage.unsavedTitle")}>
        {t("storage.unsavedText")}
      </Notice>
    </div>
  );
}
