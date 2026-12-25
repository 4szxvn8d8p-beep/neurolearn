"use client";

import { useState } from "react";
import { ArrowRight, ChevronDown, Compass, Info, MessagesSquare } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";
import { FORMATS } from "@/domain/learning/decision";
import type { ProfileView } from "@/types/api";
import { Card } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { ErrorState, Skeleton } from "@/components/ui/state";
import { FormatIcon } from "@/components/learning/format-icon";
import { Mascot } from "@/components/mascot/mascot";
import { useTour } from "@/components/tour/tour";
import { NeoExplainer } from "./neo-explainer";
import { ResultPodium } from "./result-podium";
import { MythVisual, WhyVisual } from "./result-visuals";

/**
 * Result page right after the profile test, mostly visual: a 3D podium of the
 * measured hits, why the leading format might suit the learner (as pictures), and
 * why this is not a fixed "learning type". Neo's full story is one click away.
 */
export function TestResult() {
  const { t, tk, num } = useI18n();
  const { data, error, loading, reload } = useApi<ProfileView>("/api/profile");
  const [neoOpen, setNeoOpen] = useState(false);
  const tour = useTour();

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-80" />
      </div>
    );
  }
  const s = data.suggestion;
  const sum = data.summary;
  const f = FORMATS.find((x) => x === data.startFormat) ?? null;
  const hasWinner = Boolean(f && sum && sum.spread !== "none");

  const basisText = (() => {
    const tally = s?.tallies.find((x) => x.format === f);
    switch (s?.basis) {
      case "most_hits":
        return t("profile.startExplain", { format: tk(`format.${f}`), a: tally?.correct ?? 0, b: tally?.total ?? 0 });
      case "tie_preference":
        return t("profile.startTie", { format: tk(`format.${f}`) });
      case "accessibility":
        return t("profile.startAccessibility");
      default:
        return t("profile.startOpen");
    }
  })();

  // headline with the highlighted way ("Sehen") inside the sentence
  const [before, after] = t("test.result.visual.headline", { way: "\u0000" }).split("\u0000");

  return (
    <div className="space-y-5" data-testid="test-result">
      <div className="relative isolate overflow-hidden rounded-[var(--radius-lg)] border-2 border-[#f3dfa2] bg-sun-soft p-6 shadow-[0_3px_0_#f3dfa2] sm:p-8">
        <span aria-hidden className="pointer-events-none absolute -right-10 -top-12 -z-10 size-44 rounded-full bg-sun/35" />
        <p className="eyebrow text-sun-ink">
          {t("test.result.title")} · {t("test.result.eyebrow")}
        </p>
        <h1 className="mt-1 text-[1.875rem] font-black leading-tight sm:text-[2.5rem]">
          {hasWinner && f ? (
            <>
              {before}
              <span className="title-mark">{tk(`test.result.visual.way.${f}`)}</span>
              {after}
            </>
          ) : (
            <span className="title-mark">{t("test.result.visual.headlineTie")}</span>
          )}
        </h1>
        <div className="mt-4">
          {f ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-ink py-1.5 pl-1.5 pr-4 font-bold text-white">
              <span className="rounded-[10px] bg-white p-0.5">
                <FormatIcon format={f} />
              </span>
              {t("test.result.visual.startFormat", { format: tk(`format.${f}`) })}
            </span>
          ) : (
            <span className="inline-flex rounded-full bg-ink px-4 py-1.5 font-bold text-white">{t("test.result.ownChoice")}</span>
          )}
        </div>
        <p className="prose-measure mt-3 text-[0.9375rem] text-ink-soft">{basisText}</p>
        <Button className="mt-5" onClick={tour.start} data-testid="result-tour">
          <Compass aria-hidden />
          {t("tour.startLong")}
        </Button>
      </div>

      {sum ? (
        <>
          <section className="rounded-[var(--radius-lg)] border-2 border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-6" aria-labelledby="podium-title">
            <h2 id="podium-title" className="text-[1.1875rem] font-extrabold">
              {t("test.result.visual.sceneTitle")}
            </h2>
            <ResultPodium entries={sum.formats} winner={hasWinner ? f : null} />
            <ul className="mt-4 flex flex-wrap justify-center gap-2 text-[0.8125rem] text-muted">
              {sum.formats.map((x) =>
                x.medianSeconds !== null ? (
                  <li key={x.format} className="rounded-full bg-canvas px-3 py-1 tabular">
                    <span className="font-bold text-ink">{tk(`format.${x.format}`)}</span> · {t("test.result.visual.timeShort", { s: num(x.medianSeconds, { maximumFractionDigits: 1 }) })}
                  </li>
                ) : null,
              )}
            </ul>
          </section>
          <Notice tone="info">
            {t(sum.spread === "clear" ? "test.result.spreadClear" : sum.spread === "narrow" ? "test.result.spreadNarrow" : "test.result.spreadNone", {
              n: Math.max(...sum.formats.map((x) => x.direct.total)),
            })}
          </Notice>

          {f ? <WhyVisual format={f} /> : null}
          <MythVisual format={f} questions={Math.max(...sum.formats.map((x) => x.direct.total))} />

          <Card className="p-5 sm:p-6">
            <h2 className="text-[1.1875rem] font-extrabold">{t("test.result.calibrationTitle")}</h2>
            {sum.calibration.rated === 0 ? (
              <p className="mt-2 text-[0.9375rem] text-muted">{t("test.result.calibrationNone")}</p>
            ) : (
              <>
                <dl className="mt-4 grid grid-cols-3 gap-3">
                  {(
                    [
                      ["sureRight", sum.calibration.sureRight, "bg-hint-soft text-hint-ink"],
                      ["sureWrong", sum.calibration.sureWrong, "bg-coral-soft text-ink"],
                      ["unsureRight", sum.calibration.unsureRight, "bg-grape-soft text-ink"],
                    ] as const
                  ).map(([k, n, cls]) => (
                    <div key={k} className={cn("flex flex-col-reverse rounded-[var(--radius-md)] p-3 text-center", cls)}>
                      <dt className="text-[0.8125rem] font-semibold">{t(`test.result.${k}`)}</dt>
                      <dd className="text-[1.75rem] font-black tabular">{n}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-[0.875rem] text-muted">{t("test.result.calibrationHint")}</p>
              </>
            )}
          </Card>
        </>
      ) : null}

      {data.explanation ? (
        <div>
          <button
            type="button"
            onClick={() => setNeoOpen((o) => !o)}
            aria-expanded={neoOpen}
            className="flex w-full items-center gap-3 rounded-[var(--radius-lg)] border-2 border-[#d9cff5] bg-grape-soft px-5 py-3 text-left font-extrabold shadow-[0_3px_0_#d9cff5] hover:bg-[#e6def9]"
            data-testid="neo-more"
          >
            <Mascot mood="wave" size={44} />
            <span className="flex-1">{neoOpen ? t("test.result.visual.neoLess") : t("test.result.visual.neoMore")}</span>
            <MessagesSquare className="size-5 text-grape" aria-hidden />
            <ChevronDown className={cn("size-5 transition-transform motion-reduce:transition-none", neoOpen && "rotate-180")} aria-hidden />
          </button>
          {neoOpen ? (
            <div className="mt-3">
              <NeoExplainer steps={data.explanation} />
            </div>
          ) : null}
        </div>
      ) : null}

      <Card className="p-5 sm:p-6">
        <h2 className="text-[1.1875rem] font-extrabold">{t("test.result.nextTitle")}</h2>
        <p className="prose-measure mt-2 text-[0.9375rem] text-ink-soft">{f ? t("test.result.nextText") : t("test.result.ownChoice")}</p>
        <p className="mt-3 flex items-start gap-2 text-[0.8125rem] text-muted">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("profile.disclaimer")}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button size="lg" onClick={tour.start} data-testid="result-tour-end">
            <Compass aria-hidden />
            {t("tour.startLong")}
          </Button>
          <ButtonLink href="/profile" size="lg" variant="secondary" data-testid="result-to-profile">
            {t("test.result.toProfile")}
            <ArrowRight aria-hidden />
          </ButtonLink>
          <ButtonLink href="/areas" size="lg" variant="secondary">
            {t("test.result.toAreas")}
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
