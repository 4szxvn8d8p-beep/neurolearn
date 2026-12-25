"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpen, CalendarDays, FileText, FolderPlus, GraduationCap, Layers, Plus } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/state";
import { AreaFormDialog } from "./area-form";
import type { AreaListItem } from "@/types/api";

export const KIND_ICON = { subject: BookOpen, topic: Layers, exam: GraduationCap } as const;
/** a friendly colour per area kind (fills only; text stays in ink) */
const KIND_TONE = {
  subject: { band: "bg-brand", chip: "bg-brand-soft text-brand" },
  topic: { band: "bg-hint", chip: "bg-hint-soft text-hint" },
  exam: { band: "bg-grape", chip: "bg-grape-soft text-grape" },
} as const;

export function AreasList() {
  const { t, date } = useI18n();
  const router = useRouter();
  const { data, error, loading, reload } = useApi<{ areas: AreaListItem[] }>("/api/areas");
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] font-black sm:text-[2.375rem]"><span className="title-mark">{t("areas.title")}</span></h1>
          <p className="mt-1 text-muted">{t("areas.lead")}</p>
        </div>
        {data?.areas.length ? (
          <Button onClick={() => setOpen(true)} data-testid="create-area" data-tour="create-area">
            <Plus aria-hidden />
            {t("areas.create")}
          </Button>
        ) : null}
      </div>
      {error ? <ErrorState error={error} onRetry={reload} /> : null}
      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : null}
      {data && data.areas.length === 0 ? (
        <EmptyState
          icon={<FolderPlus />}
          title={t("areas.empty")}
          action={
            <Button onClick={() => setOpen(true)} data-testid="create-area" data-tour="create-area">
              <Plus aria-hidden />
              {t("areas.create")}
            </Button>
          }
        >
          {t("areas.emptyText")}
        </EmptyState>
      ) : null}
      {data && data.areas.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.areas.map((a) => {
            const Icon = KIND_ICON[a.kind];
            return (
              <li key={a.id}>
                <Link href={`/areas/${a.id}`} className="group block h-full rounded-[var(--radius-lg)] focus-visible:outline-offset-4">
                  <Card className="card-lift relative flex h-full flex-col overflow-hidden p-5 pt-7 group-hover:border-line-strong">
                    <span aria-hidden className={`absolute inset-x-0 top-0 h-2 ${KIND_TONE[a.kind].band}`} />
                    <div className="flex items-start justify-between gap-3">
                      <span className={`grid size-12 place-items-center rounded-[14px] transition-transform duration-200 group-hover:-rotate-6 motion-reduce:transition-none ${KIND_TONE[a.kind].chip}`}>
                        <Icon className="size-6" aria-hidden />
                      </span>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {a.isExample ? <Badge tone="warn">{t("areas.example")}</Badge> : null}
                        <Badge>{t(a.examType ? `examType.${a.examType}` : `kind.${a.kind}`)}</Badge>
                      </div>
                    </div>
                    <h2 className="mt-4 text-[1.1875rem] font-extrabold group-hover:text-brand">{a.title}</h2>
                    {a.description ? <p className="mt-1 line-clamp-2 text-[0.9375rem] text-muted">{a.description}</p> : null}
                    <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-[0.875rem] text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="size-4" aria-hidden />
                        {t("areas.documents", { n: a.documentCount })}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="size-4" aria-hidden />
                        {t("areas.topics", { n: a.topicCount })}
                      </span>
                      {a.examAt ? (
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="size-4" aria-hidden />
                          {t("areas.exam", { date: date(a.examAt) })}
                        </span>
                      ) : null}
                    </div>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
      <AreaFormDialog
        open={open}
        onClose={() => setOpen(false)}
        onSaved={(id) => {
          setOpen(false);
          router.push(`/areas/${id}`);
        }}
      />
    </div>
  );
}
