"use client";

import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state";
import { useI18n } from "@/i18n/provider";

export function NotFoundView() {
  const { t } = useI18n();
  return (
    <EmptyState title={<span role="heading" aria-level={1}>{t("crash.notFoundTitle")}</span>} action={<ButtonLink href="/">{t("nav.today")}</ButtonLink>}>
      {t("crash.notFoundText")}
    </EmptyState>
  );
}
