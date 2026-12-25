"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useRouteParams } from "@/lib/route-params";
import { ChevronLeft, MessageCircleQuestion, Pencil, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/state";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { Tabs, TabPanel } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { CoachPanel } from "@/components/coach/coach-panel";
import { AreaFormDialog } from "./area-form";
import { KIND_ICON } from "./areas-list";
import { MaterialTab } from "./material-tab";
import { TopicsTab } from "./topics-tab";
import { ReviewsTab } from "./reviews-tab";
import type { AreaDetail } from "@/types/api";

type Tab = "material" | "topics" | "reviews";

export function AreaView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = useRouteParams(params);
  const { t, date, relDays } = useI18n();
  const router = useRouter();
  const search = useSearchParams();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<AreaDetail>(`/api/areas/${id}`);
  const initialTab = (search.get("tab") as Tab) || "material";
  const [tab, setTab] = useState<Tab>(["material", "topics", "reviews"].includes(initialTab) ? initialTab : "material");
  const [coachOpen, setCoachOpen] = useState(search.get("coach") === "1");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const h = () => reload();
    window.addEventListener("neurolearn:refresh", h);
    return () => window.removeEventListener("neurolearn:refresh", h);
  }, [reload]);

  const changeTab = (v: Tab) => {
    setTab(v);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", v);
    window.history.replaceState(null, "", url);
  };

  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/areas" className="inline-flex items-center gap-1 text-[0.9375rem] font-semibold text-brand hover:underline">
          <ChevronLeft className="size-4" aria-hidden />
          {t("nav.areas")}
        </Link>
        <ErrorState error={error} onRetry={error.status === 404 ? undefined : reload} />
      </div>
    );
  }
  if (!data) return <PageSkeleton />;
  const { area } = data;
  const Icon = KIND_ICON[area.kind];

  const remove = async () => {
    setDeleting(true);
    try {
      await api(`/api/areas/${id}`, { method: "DELETE", json: { confirm: true } });
      toast(t("area.deleted"));
      router.push("/areas");
    } catch (e) {
      toast(t((e instanceof ApiError ? e.messageKey : "error.generic") as never), "error");
      setDeleting(false);
    }
  };

  const coach = <CoachPanel areaId={id} areaTitle={area.title} onClose={() => setCoachOpen(false)} className="h-full" />;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/areas" className="inline-flex items-center gap-1 text-[0.9375rem] font-semibold text-brand hover:underline">
          <ChevronLeft className="size-4" aria-hidden />
          {t("nav.areas")}
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-1 grid size-11 shrink-0 place-items-center rounded-[12px] bg-brand-soft text-brand">
              <Icon className="size-5.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="text-[1.75rem] font-bold leading-tight sm:text-[2rem]">{area.title}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[0.9375rem] text-muted">
                <Badge>{t(area.examType ? `examType.${area.examType}` : `kind.${area.kind}`)}</Badge>
                {area.isExample ? <Badge tone="warn">{t("areas.example")}</Badge> : null}
                {area.examAt ? <span>{t("area.examCountdown", { when: `${date(area.examAt)} · ${relDays(area.examAt)}` })}</span> : null}
              </div>
              {area.description ? <p className="prose-measure mt-2 text-ink-soft">{area.description}</p> : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" onClick={() => setCoachOpen((v) => !v)} aria-expanded={coachOpen} className="min-[960px]:hidden" data-testid="toggle-coach">
              <MessageCircleQuestion aria-hidden />
              {coachOpen ? t("coach.closeCoach") : t("coach.openCoach")}
            </Button>
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              <Pencil aria-hidden />
              {t("common.edit")}
            </Button>
            <Button variant="ghost" onClick={() => setDeleteOpen(true)} aria-label={t("common.delete")}>
              <Trash2 aria-hidden />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 min-[960px]:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className={coachOpen ? "hidden min-[960px]:block" : undefined}>
          <Tabs<Tab>
            idBase="area"
            label={area.title}
            value={tab}
            onChange={changeTab}
            tabs={[
              { value: "material", label: t("area.tabs.material"), count: data.documents.length },
              { value: "topics", label: t("area.tabs.topics"), count: data.topics.length },
              { value: "reviews", label: t("area.tabs.reviews"), count: data.reviews.length },
            ]}
          />
          <TabPanel idBase="area" value={tab}>
            {tab === "material" ? <MaterialTab areaId={id} documents={data.documents} onChange={reload} /> : null}
            {tab === "topics" ? <TopicsTab areaId={id} topics={data.topics} documents={data.documents} onChange={reload} /> : null}
            {tab === "reviews" ? <ReviewsTab reviews={data.reviews} onChange={reload} /> : null}
          </TabPanel>
        </div>
        <aside className={coachOpen ? "min-[960px]:sticky min-[960px]:top-24 min-[960px]:h-[calc(100dvh-8rem)]" : "hidden min-[960px]:sticky min-[960px]:top-24 min-[960px]:block min-[960px]:h-[calc(100dvh-8rem)]"}>
          {coach}
        </aside>
      </div>

      <AreaFormDialog
        open={editOpen}
        area={area}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          void reload();
        }}
      />
      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={t("area.deleteTitle")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" onClick={remove} disabled={deleting} data-testid="confirm-delete">
              <Trash2 aria-hidden />
              {t("area.deleteConfirm")}
            </Button>
          </>
        }
      >
        <p>{t("area.deleteText", { title: area.title, docs: area.documentCount })}</p>
      </Dialog>
      {loading ? <span className="sr-only" role="status">{t("common.loading")}</span> : null}
    </div>
  );
}
