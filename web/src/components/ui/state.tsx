"use client";

import type { ReactNode } from "react";
import { Loader2, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Mascot } from "@/components/mascot/mascot";
import { useI18n } from "@/i18n/provider";
import type { ApiError } from "@/lib/api";
import { Button } from "./button";
import { Notice } from "./notice";

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2 text-muted", className)}>
      <Loader2 className="size-5 animate-spin" aria-hidden />
      {label ? <span>{label}</span> : <span className="sr-only">…</span>}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-[var(--radius-md)] bg-ink/[0.06]", className)} />;
}

export function LoadingBlock({ lines = 3 }: { lines?: number }) {
  const { t } = useI18n();
  return (
    <div className="space-y-3" aria-busy="true">
      <span className="sr-only" role="status">
        {t("common.loading")}
      </span>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn("h-5", i === 0 ? "w-1/3" : i % 2 ? "w-full" : "w-5/6")} />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError | Error; onRetry?: () => void }) {
  const { tk, t } = useI18n();
  const key = "messageKey" in error ? (error as ApiError).messageKey : "error.generic";
  const extra = "extra" in error ? ((error as ApiError).extra as Record<string, string | number>) : {};
  return (
    <Notice
      tone="error"
      action={
        onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RotateCw aria-hidden />
            {t("common.retry")}
          </Button>
        ) : null
      }
    >
      {tk(key, extra)}
    </Notice>
  );
}

export function EmptyState({ icon, title, children, action, className, mascot = true }: { icon?: ReactNode; title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string; mascot?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center rounded-[var(--radius-lg)] border border-dashed border-line-strong bg-surface-2 px-6 py-10 text-center", className)}>
      {mascot ? (
        <div className="relative mb-3">
          <Mascot mood="think" size={64} animated={false} />
          {icon ? <div className="absolute -bottom-1 -right-3 grid size-9 place-items-center rounded-full border-2 border-white bg-brand text-white [&_svg]:size-4.5">{icon}</div> : null}
        </div>
      ) : icon ? (
        <div className="mb-3 grid size-12 place-items-center rounded-full bg-brand-soft text-brand [&_svg]:size-6">{icon}</div>
      ) : null}
      <p className="text-[1.0625rem] font-semibold text-ink">{title}</p>
      {children ? <div className="prose-measure mt-1.5 text-[0.9375rem] text-muted">{children}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
