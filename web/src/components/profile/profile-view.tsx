"use client";

import { useEffect, useState } from "react";
import { FlaskConical, GraduationCap, Info, RotateCcw, Scale, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api";
import { Button, ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardSection } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { ErrorState, Skeleton } from "@/components/ui/state";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { FORMATS } from "@/domain/learning/decision";
import { FormatIcon } from "@/components/learning/format-icon";
import { ProgressCharts, FORMAT_COLOR } from "@/components/charts/charts";
import { useGame } from "@/components/game/game-provider";
import { BadgeGrid, LevelBar } from "@/components/game/game-ui";
import { Mascot } from "@/components/mascot/mascot";
import type { ProfileView as PV, ProgressData, ResetPreview } from "@/types/api";

function TallyBars({ rows }: { rows: Array<{ format: string; correct: number; total: number }> }) {
  const { t, tk } = useI18n();
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.format} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3">
          <span className="text-[0.9375rem] font-semibold">{tk(`format.${r.format}`)}</span>
          <span className="flex h-3 gap-0.5" aria-hidden>
            {Array.from({ length: r.total }).map((_, i) => (
              <span key={i} className="h-full flex-1 rounded-[3px]" style={{ background: i < r.correct ? FORMAT_COLOR[r.format] : "rgb(19 46 67 / 0.08)" }} />
            ))}
          </span>
          <span className="text-[0.9375rem] font-semibold tabular">{t("profile.tally", { a: r.correct, b: r.total })}</span>
        </li>
      ))}
    </ul>
  );
}

export function ProfileView() {
  const { t, tk, num } = useI18n();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi<PV>("/api/profile");
  const progress = useApi<ProgressData>("/api/progress");
  const [resetOpen, setResetOpen] = useState(false);
  const [preview, setPreview] = useState<ResetPreview | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = () => {
      void reload();
      void progress.reload();
    };
    window.addEventListener("neurolearn:refresh", h);
    return () => window.removeEventListener("neurolearn:refresh", h);
  }, [reload, progress]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-48" />
        <Skeleton className="h-72" />
      </div>
    );
  }
  if (!data) return null;
  const s = data.suggestion;
  const basis = s?.basis ?? (data.startBasis as string | null);

  const choose = async (v: string) => {
    try {
      setData(await api<PV>("/api/profile/start-format", { method: "PUT", json: { format: v === "auto" ? null : v } }));
      toast(t("common.saved"));
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    }
  };

  const openReset = async () => {
    setPreview(await api<ResetPreview>("/api/profile/reset"));
    setResetOpen(true);
  };
  const doReset = async () => {
    setBusy(true);
    try {
      await api("/api/profile/reset", { json: { confirm: true } });
      toast(t("profile.resetDone"));
      setResetOpen(false);
      window.dispatchEvent(new Event("neurolearn:refresh"));
      await reload();
      await progress.reload();
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    } finally {
      setBusy(false);
    }
  };

  const learnTotal = s?.tallies.reduce((a, r) => a + r.total, 0) ?? 0;
  const startText = (() => {
    if (!s) return null;
    const f = data.startFormat;
    const tally = s.tallies.find((x) => x.format === f);
    switch (basis) {
      case "most_hits":
        return t("profile.startExplain", { format: tk(`format.${f}`), a: tally?.correct ?? 0, b: tally?.total ?? 0 });
      case "tie_preference":
        return t("profile.startTie", { format: tk(`format.${f}`) });
      case "accessibility":
        return t("profile.startAccessibility");
      case "incomplete":
        return t("profile.startIncomplete");
      default:
        return t("profile.startOpen");
    }
  })();
  const p = data.profile;
  const selfRows = [
    p.preferredFormat ? [t("profile.preference"), tk(`format.${p.preferredFormat}`)] : null,
    p.motivation ? [t("profile.motivation"), `${p.motivation}/5`] : null,
    p.concentration ? [t("profile.concentration"), `${p.concentration}/5`] : null,
    p.studyMinutes != null ? [t("profile.studyMinutes"), t("common.minutes", { n: p.studyMinutes })] : null,
    p.methods.length ? [t("profile.methods"), p.methods.map((m) => tk(`method.${m}`)).join(", ")] : null,
    p.habits ? [t("profile.habits"), tk(`habit.${p.habits}`)] : null,
  ].filter(Boolean) as string[][];
  const pd = progress.data;
  // topics with question cards look the same in every format: nothing to compare
  const recs = (pd?.comparisons ?? []).filter((r) => !r.cards);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[2rem] font-black sm:text-[2.375rem]"><span className="title-mark">{t("profile.title")}</span></h1>
        <p className="mt-1 text-muted">{t("profile.lead")}</p>
      </div>

      <GameSection />

      {!data.lastRun ? (
        <Card data-tour="start-format" className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-[12px] bg-brand-soft text-brand">
              <GraduationCap className="size-5.5" aria-hidden />
            </span>
            <p className="font-semibold">{t("profile.noTest")}</p>
          </div>
          <ButtonLink href="/profile/test">{data.activeRunId ? t("profile.resumeTest") : t("profile.doTest")}</ButtonLink>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <CardSection id="p-start" title={t("profile.startTitle")} className="lg:col-span-1">
            <div className="flex items-center gap-3" data-tour="start-format">
              {data.effectiveStartFormat ? <FormatIcon format={data.effectiveStartFormat} size="lg" /> : null}
              <p className="text-[1.25rem] font-bold" data-testid="start-format">
                {data.effectiveStartFormat ? tk(`format.startLabel.${data.effectiveStartFormat}`) : t("format.open")}
              </p>
            </div>
            {data.chosenFormat ? <Badge tone="brand" className="mt-2">{t("profile.chosen")}</Badge> : null}
            <p className="mt-3 text-[0.9375rem] text-ink-soft">{startText}</p>
            <div className="mt-4">
              <p className="mb-2 text-[0.875rem] font-semibold">{t("profile.chooseOwn")}</p>
              <Segmented
                size="sm"
                label={t("profile.chooseOwn")}
                value={data.chosenFormat ?? "auto"}
                onChange={choose}
                options={[{ value: "auto", label: t("profile.noChoice") }, ...FORMATS.map((f) => ({ value: f, label: t(`format.${f}`) }))]}
              />
            </div>
            <p className="mt-4 flex gap-2 text-[0.8125rem] text-muted">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("profile.disclaimer")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/profile/test" variant="secondary" size="sm">
                <RotateCcw aria-hidden />
                {data.activeRunId ? t("profile.resumeTest") : t("profile.redoTest")}
              </ButtonLink>
            </div>
          </CardSection>

          <CardSection id="p-measured" title={t("profile.sections.measured")} description={`n = ${learnTotal}`}>
            {s ? <TallyBars rows={s.tallies} /> : null}
            <h3 className="mt-6 font-semibold">{t("profile.sections.recall")}</h3>
            <div className="mt-2">{s ? <TallyBars rows={s.recall} /> : null}</div>
            <p className="mt-3 text-[0.8125rem] text-muted">{t("profile.recallNote")}</p>
          </CardSection>

          <CardSection id="p-self" title={t("profile.sections.self")}>
            {selfRows.length ? (
              <dl className="space-y-2.5">
                {selfRows.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[0.8125rem] text-muted">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-[0.9375rem] text-muted">{t("profile.selfEmpty")}</p>
            )}
          </CardSection>
        </div>
      )}

      <CardSection id="p-later" title={t("profile.sections.later")} action={<Scale className="size-5 text-muted" aria-hidden />}>
        {progress.error ? <ErrorState error={progress.error} onRetry={progress.reload} /> : null}
        {!pd ? (
          <Skeleton className="h-24" />
        ) : recs.length === 0 || recs.every((r) => !r.recommendation) ? (
          <div className="space-y-3">
            <Notice tone="info" title={t("profile.noData")}>
              {t("profile.noDataText")}
            </Notice>
            {recs.length ? (
              <ul className="space-y-1 text-[0.9375rem]">
                {recs.map((r) => (
                  <li key={r.topicId} className="flex flex-wrap justify-between gap-2">
                    <span className="font-semibold">{r.topicTitle}</span>
                    <span className="text-muted">{t("profile.validObs", { n: r.validObservations })}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-3">
            {recs.map((r) => (
              <li key={r.topicId} className="rounded-[var(--radius-md)] bg-surface-2 p-4 ring-1 ring-line">
                <p className="font-semibold">{r.topicTitle}</p>
                <p className="mt-1 text-[0.9375rem]">{r.recommendation ? t("profile.recommendation", { format: tk(`format.${r.recommendation}`) }) : t("profile.noData")}</p>
                <p className="mt-1 text-[0.875rem] text-muted">
                  {r.ranked.map((x) => `${tk(`format.${x.format}`)}: ${num(Math.round(x.mean * 100))} % (n=${x.n})`).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CardSection>

      {pd ? (
        <section aria-labelledby="charts-h" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="charts-h" className="text-[1.25rem] font-bold">
              {t("profile.progressTitle")}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {pd.totals.containsExample ? <Badge tone="warn" icon={<FlaskConical />}>{t("profile.exampleData")}</Badge> : null}
              {pd.totals.containsSimulated ? <Badge tone="warn">{t("profile.simulatedData")}</Badge> : null}
            </div>
          </div>
          <p className="text-[0.9375rem] text-muted">
            {t("charts.totals", { s: pd.totals.sessions, a: pd.totals.attempts, m: num(Math.round(pd.totals.activeMs / 6000) / 10), h: pd.totals.assistedAttempts })}
          </p>
          <ProgressCharts data={pd} />
        </section>
      ) : null}

      <Card className="flex flex-wrap items-center justify-between gap-3 border-danger/20 p-5">
        <p className="text-[0.9375rem] text-ink-soft">{t("settings.dataText")}</p>
        <Button variant="secondary" onClick={openReset} data-testid="reset-open">
          <Trash2 aria-hidden />
          {t("profile.reset")}
        </Button>
      </Card>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={t("profile.resetTitle")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="danger" onClick={doReset} disabled={busy} data-testid="reset-confirm">
              {t("profile.resetConfirm")}
            </Button>
          </>
        }
      >
        {preview ? <p>{t("profile.resetText", { areas: preview.areas, documents: preview.documents, runs: preview.runs })}</p> : null}
      </Dialog>
    </div>
  );
}

function GameSection() {
  const { game } = useGame();
  const { t } = useI18n();
  if (!game) return null;
  return (
    <Card className="scroll-mt-24 overflow-hidden" id="badges">
      <section aria-labelledby="badges-title">
        <div className="flex flex-col gap-4 border-b border-line p-5 sm:flex-row sm:items-center sm:p-6">
          <Mascot mood="happy" size={72} interactive className="hidden sm:block" />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="badges-title" className="text-[1.25rem] font-bold">{t("game.badges")}</h2>
              <p className="text-[0.9375rem] text-muted">{t("game.badgesCount", { a: game.earnedCount, b: game.badges.length })}</p>
            </div>
            <LevelBar game={game} className="max-w-lg" />
          </div>
        </div>
        <div className="space-y-4 p-5 sm:p-6">
        <p className="text-[0.875rem] text-muted">{t("game.fairPlay")} {t("game.exampleNote")}</p>
        <BadgeGrid game={game} />
        </div>
      </section>
    </Card>
  );
}
