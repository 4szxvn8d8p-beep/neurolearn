"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state";
import { useI18n } from "@/i18n/provider";

/**
 * A view crashed, or a new version was published and an old file is gone. Reloading
 * fixes the second case and loses nothing: answers are saved one by one.
 */
export default function PageError({ error }: { error: unknown }) {
  const { t } = useI18n();
  useEffect(() => {
    console.error("[page]", error instanceof Error ? error.name : typeof error);
  }, [error]);
  return (
    <div role="alert">
      <EmptyState title={t("crash.title")} action={<Button onClick={() => window.location.reload()}>{t("crash.reload")}</Button>}>
        {t("crash.text")}
      </EmptyState>
    </div>
  );
}
