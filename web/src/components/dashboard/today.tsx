"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, CalendarClock, CircleCheck, FileText, FolderPlus, GraduationCap, Lightbulb, MessageCircleQuestion, Play, Repeat2, Upload } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/hooks/use-api";
import { useStartSession } from "@/hooks/use-start-session";
import { Button, ButtonLink } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingBlock, Skeleton } from "@/components/ui/state";
import { AreaFormDialog } from "@/components/areas/area-form";
import { FormatIcon } from "@/components/learning/format-icon";
import type { DashboardData } from "@/types/api";
import { TourOffer } from "@/components/tour/tour";
import { useGame } from "@/components/game/game-provider";
import { GameStrip } from "@/components/game/game-ui";
import { Mascot } from "@/components/mascot/mascot";
import { useAudience } from "@/components/layout/audience";
import { testMinutes } from "@/domain/learning/age";

function greetingKey(d: Date) {
  const h = d.getHours();
  return h < 11 ? "home.greetingMorning" : h < 18 ? "home.greetingDay" : "home.greetingEvening";
}

export function Today() {
  const { t, tk, date } = useI18n();
  const { plan } = useAudience();
  const router = useRouter();
  const { data, error, loading, reload, version } = useApi<DashboardData>("/api/dashboard");
  // Next keeps visited pages alive in a hidden <Activity>; when shown again the
  // data may be stale, so only data loaded after this (re)mount may redirect.
  const mountVersion = useRef<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const { start, busy } = useStartSession();
  const { game } = useGame();

  useEffect(() => {
    const h = () => reload();
    window.addEventListener("neurolearn:refresh", h);
    return () => window.removeEventListener("neurolearn:refresh", h);
  }, [reload]);

  useEffect(() => {
    mountVersion.current = version;
    return () => {
      mountVersion.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- record the version once per (re)mount
  }, []);

  useEffect(() => {
    if (mountVersion.current === null || version <= mountVersion.current) return;
    if (data && (data.onboarding === "new" || data.ageGroup === null)) router.replace("/welcome");
  }, [data, router, version]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-44 w-full" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-60 lg:col-span-2" />
          <Skeleton className="h-60" />
        </div>
      </div>
    );
  }
  if (!data) return null;
  const now = new Date();
  const p = data.primary;

  const primaryAction = () => {
    switch (p.type) {
      case "review":
        return start(p.topicId, { kind: "review" });
      case "continue":
        return router.push(`/learn/${p.sessionId}`);
      case "start_topic":
        return start(p.topicId, { kind: "now" });
      case "next_step":
        return start(p.topicId, { kind: "now", variant: p.variant, previousId: p.previousId, format: p.format ?? undefined });
      case "confirm_topic":
        return router.push(`/areas/${p.areaId}?tab=topics`);
      case "add_material":
        return router.push(`/areas/${p.areaId}`);
      default:
        return setCreateOpen(true);
    }
  };
  const PrimaryIcon = p.type === "review" ? Repeat2 : p.type === "continue" || p.type === "start_topic" || p.type === "next_step" ? Play : p.type === "add_material" ? Upload : p.type === "confirm_topic" ? CircleCheck : FolderPlus;
  const primaryText = t(`home.primary.${p.type}Text`, {
    topic: "topicTitle" in p ? p.topicTitle : "",
    area: "areaTitle" in p ? p.areaTitle : "",
    action: p.type === "next_step" ? tk(`${p.cards ? "cards.action" : "action"}.${p.action}`) : "",
  });

  // why exactly this step: from the measured result, or the time since the last unit
  const reasonText = (cards: boolean, r: string) => tk(`${cards ? "cards.reason" : "reason"}.${r === "confident_error" ? "confident_error_short" : r}`);
  const primaryReason = p.type === "next_step" ? reasonText(p.cards, p.reason) : null;

  return (
    <div className="space-y-6 sm:space-y-8">
      <section aria-labelledby="home-title" className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
        <div className="relative flex items-center gap-4 overflow-hidden rounded-[var(--radius-lg)] border-2 border-[#f3dfa2] bg-sun-soft p-5 shadow-[0_3px_0_#f3dfa2] sm:gap-6 sm:p-6">
          <span aria-hidden className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-sun/30" />
          <span aria-hidden className="pointer-events-none absolute -bottom-8 right-24 size-16 rounded-full border-[6px] border-coral/25 max-sm:hidden" />
          <Mascot mood={game?.week.learnedToday ? "happy" : "wave"} size={92} label={t("mascot.label")} interactive className="hidden min-[400px]:block" />
          <div className="relative min-w-0">
            <p className="text-[0.9375rem] font-semibold text-sun-ink">{date(now, { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 id="home-title" className="mt-0.5 text-[2rem] font-black leading-tight sm:text-[2.5rem]">
              <span className="title-mark">{t(greetingKey(now))}</span>
            </h1>
            <p className="mt-1 text-ink-soft">
              {!game || game.xp === 0
                ? t("mascot.heroNew")
                : game.week.done
                  ? t("mascot.heroWeekDone")
                  : game.week.count > 0
                    ? t("mascot.heroWeek", { a: game.week.count, n: game.week.goal })
                    : t("mascot.heroDefault")}
            </p>
          </div>
        </div>
        <div data-tour="next-step" className="relative isolate flex flex-col overflow-hidden rounded-[var(--radius-lg)] bg-ink p-5 text-white shadow-[0_4px_0_#0b1d2b] sm:p-6">
          <span aria-hidden className="pointer-events-none absolute -right-12 -top-14 -z-10 size-44 rounded-full bg-brand" />
          <span aria-hidden className="pointer-events-none absolute -bottom-6 right-16 -z-10 size-14 rounded-full bg-hint" />
          <span aria-hidden className="pointer-events-none absolute bottom-10 right-6 -z-10 size-4 rounded-full bg-sun" />
          <p className="eyebrow text-[#9fd8c9]">{t("home.nextStep")}</p>
          <h2 className="mt-1 text-[1.375rem] font-bold leading-snug text-white">{t(`home.primary.${p.type}`)}</h2>
          <p className="mt-1 text-[0.9375rem] text-white/80">{primaryText}</p>
          {primaryReason ? (
            <p className="mt-2 text-[0.875rem] text-white/80" data-testid="primary-reason">
              <span className="font-bold text-white">{t("home.whyNow")}</span> {primaryReason}
            </p>
          ) : null}
          <div className="min-h-5 flex-1" aria-hidden />
          <Button size="lg" variant="white" onClick={primaryAction} disabled={busy} className="w-full sm:w-auto sm:self-start" data-testid="primary-action">
            <PrimaryIcon aria-hidden />
            {t(`home.primary.${p.type}`)}
          </Button>
        </div>
      </section>

      {!data.tourSeen && data.onboarding !== "new" ? <TourOffer onDeclined={reload} /> : null}

      {game ? <GameStrip game={game} /> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <CardSection id="h-reviews" title={t("home.dueReviews")} action={<CalendarClock className="size-5 text-muted" aria-hidden />}>
            {data.dueReviews.length === 0 && data.upcomingReviews.length === 0 ? (
              <p className="text-[0.9375rem] text-muted">{t("home.noReviews")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {[...data.dueReviews, ...data.upcomingReviews].map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{r.topicTitle}</p>
                      <p className="text-[0.875rem] text-muted">
                        {r.areaTitle} · {r.due ? t("reviews.due") : t("reviews.dueAt", { when: date(r.effectiveDueAt, { dateStyle: "medium", timeStyle: "short" }) })} · {t("reviews.stage", { n: r.stage })}
                        {r.overrideAt ? ` · ${t("reviews.moved")}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.isExample ? <Badge tone="warn">{t("common.example")}</Badge> : null}
                      {r.due ? (
                        <Badge tone="warm">{t("reviews.due")}</Badge>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => start(r.topicId, { kind: "review" })}>
                          {t("reviews.early")}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardSection>

          <CardSection id="h-results" title={t("home.lastResults")}>
            {data.recentResults.length === 0 ? (
              <p className="text-[0.9375rem] text-muted">{t("home.noResults")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {data.recentResults.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-3">
                      <FormatIcon format={r.format} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{r.topicTitle}</p>
                        <p className="text-[0.875rem] text-muted">
                          {date(r.finishedAt!, { dateStyle: "medium" })} · {t(`format.${r.format}`)} · {r.kind === "review" ? t("charts.kindReview") : t("charts.kindNow")}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {r.isExample || r.prepared ? <Badge tone="warn">{t("common.example")}</Badge> : null}
                      {r.assisted ? <Badge tone="neutral">{t("learn.assisted")}</Badge> : null}
                      <span className="font-semibold tabular">{t("common.of", { a: r.correct, b: r.total })}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardSection>

          {data.recommendation ? (
            <CardSection id="h-reco" title={t("home.recommendation")} action={<Lightbulb className="size-5 text-hint" aria-hidden />}>
              <p className="font-semibold">{tk(`${data.recommendation.cards ? "cards.action" : "action"}.${data.recommendation.action}`)}</p>
              <p className="mt-1 text-[0.9375rem] text-muted">
                {data.recommendation.topicTitle} · {reasonText(data.recommendation.cards, data.recommendation.reason)}
              </p>
              <p className="mt-1 text-[0.875rem] text-muted">{t("home.basis", { a: data.recommendation.correct, b: data.recommendation.total })}</p>
            </CardSection>
          ) : null}
        </div>

        <div className="space-y-6">
          <CardSection id="h-profile" title={t("home.profileCard")}>
            {data.hasProfileRun ? (
              <div className="flex items-center gap-3">
                {data.startFormat ? <FormatIcon format={data.startFormat} size="lg" /> : null}
                <div>
                  <p className="text-[0.875rem] text-muted">{t("home.startFormat")}</p>
                  <p className="font-semibold">{data.startFormat ? t(`format.startLabel.${data.startFormat}`) : t("format.open")}</p>
                  <Link href="/profile" className="text-[0.9375rem] font-semibold text-brand hover:underline">
                    {t("nav.profile")} →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[0.9375rem] text-muted">{t("home.profileTestText")}</p>
                <ButtonLink href="/profile/test" variant="soft" size="sm">
                  <GraduationCap aria-hidden />
                  {data.activeRunId ? t("home.profileTestResume") : t("home.profileTestCta", { min: `${testMinutes(plan, 3)}–${testMinutes(plan, 5)}` })}
                </ButtonLink>
              </div>
            )}
          </CardSection>

          <CardSection id="h-exams" title={t("home.exams")}>
            {data.exams.length === 0 ? (
              <p className="text-[0.9375rem] text-muted">{t("home.noExams")}</p>
            ) : (
              <ul className="space-y-2">
                {data.exams.map((e) => (
                  <li key={e.id}>
                    <Link href={`/areas/${e.id}`} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-1.5 -mx-2 hover:bg-ink/[0.04]">
                      <span className="truncate font-semibold">{e.title}</span>
                      <span className="shrink-0 text-[0.875rem] text-muted">{date(e.examAt, { day: "numeric", month: "short" })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardSection>

          <CardSection id="h-areas" title={t("home.activeAreas")} action={<Link href="/areas" className="text-[0.875rem] font-semibold text-brand hover:underline">{t("nav.areas")}</Link>}>
            {data.areas.length === 0 ? (
              <EmptyState icon={<FolderPlus />} title={t("home.noAreas")} className="py-6" />
            ) : (
              <ul className="space-y-1">
                {data.areas.map((a) => (
                  <li key={a.id}>
                    <Link href={`/areas/${a.id}`} className="-mx-2 flex items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-2 hover:bg-ink/[0.04]">
                      <span className="flex min-w-0 items-center gap-2">
                        <BookOpen className="size-4 shrink-0 text-muted" aria-hidden />
                        <span className="truncate font-semibold">{a.title}</span>
                      </span>
                      <span className="shrink-0 text-[0.8125rem] text-muted">{t("areas.documents", { n: a.documentCount })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardSection>

          <CardSection id="h-material" title={t("home.recentMaterial")}>
            {data.recentDocuments.length === 0 ? (
              <p className="text-[0.9375rem] text-muted">{t("home.noMaterial")}</p>
            ) : (
              <ul className="space-y-1">
                {data.recentDocuments.map((d) => (
                  <li key={d.id}>
                    <Link href={d.state === "ready" ? `/areas/${d.areaId}/documents/${d.id}` : `/areas/${d.areaId}`} className="-mx-2 flex items-center gap-2 rounded-[var(--radius-md)] px-2 py-2 hover:bg-ink/[0.04]">
                      <FileText className="size-4 shrink-0 text-muted" aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-medium">{d.name}</span>
                      {d.state !== "ready" ? <Badge tone="danger">{t(`docs.state.${d.state}`)}</Badge> : <span className="text-[0.8125rem] text-muted">{d.areaTitle}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardSection>

          <CardSection id="h-coach" title={t("home.coachAccess")} action={<MessageCircleQuestion className="size-5 text-hint" aria-hidden />}>
            <p className="text-[0.9375rem] text-muted">{t("home.coachAccessText")}</p>
            {data.areas.length ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {data.areas.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <ButtonLink href={`/areas/${a.id}?coach=1`} variant="secondary" size="sm">
                      {a.title}
                      <ArrowRight aria-hidden />
                    </ButtonLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[0.875rem] text-subtle">{t("coach.noAreas")}</p>
            )}
          </CardSection>
        </div>
      </div>

      <AreaFormDialog open={createOpen} onClose={() => setCreateOpen(false)} onSaved={(id) => {
          setCreateOpen(false);
          router.push(`/areas/${id}`);
        }} />
      {loading ? <LoadingBlock lines={0} /> : null}
    </div>
  );
}
