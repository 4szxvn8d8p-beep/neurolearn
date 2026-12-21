"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * Segment bar like the mockup: each block is 1 cm on the map and stands for
 * `per` metres. Purely illustrative, with a text alternative.
 */
export function ScaleBar({ n, per, highlight }: { n: number; per: number; highlight?: number }) {
  const { t, num } = useI18n();
  const [showText, setShowText] = useState(false);
  const count = Math.max(1, Math.min(n, 12));
  return (
    <figure className="space-y-2">
      <div role="img" aria-label={t("explain.sketchAlt", { n: count, per: num(per) })} className="flex flex-wrap gap-1.5">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            aria-hidden
            className={cn(
              "flex h-12 min-w-[4.5rem] flex-1 basis-[4.5rem] items-center justify-center rounded-[6px] text-[0.9375rem] font-bold tabular sm:max-w-[9rem]",
              (highlight ?? count) > i ? (i % 2 === 0 ? "bg-hint text-white" : "bg-hint-soft text-hint-ink") : "bg-ink/[0.05] text-subtle",
            )}
          >
            {num(per)} m
          </div>
        ))}
      </div>
      <figcaption>
        <button type="button" onClick={() => setShowText((v) => !v)} aria-expanded={showText} className="text-[0.875rem] font-semibold text-brand hover:underline">
          {showText ? t("learn.hideTextAlt") : t("learn.textAlt")}
        </button>
        {showText ? <p className="mt-1 text-[0.9375rem] text-ink-soft">{t("explain.sketchAlt", { n: count, per: num(per) })}</p> : null}
      </figcaption>
    </figure>
  );
}

/** Interactive variant: the learner lays 1-cm segments and sees the running total. */
function SegmentBuilder({ per }: { per: number }) {
  const { t, num } = useI18n();
  const [n, setN] = useState(1);
  return (
    <div className="space-y-3">
      <ScaleBar n={n} per={per} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setN((x) => Math.max(1, x - 1))} disabled={n <= 1} aria-label={t("explain.removeSegment")}>
          <Minus aria-hidden />
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setN((x) => Math.min(12, x + 1))} disabled={n >= 12}>
          <Plus aria-hidden />
          {t("explain.addSegment")}
        </Button>
        <p className="text-[1.0625rem] font-bold tabular" aria-live="polite">
          {t("explain.segments", { n })}: {n} × {num(per)} m = {num(n * per)} m
        </p>
      </div>
    </div>
  );
}

export function Explanation({ format, per, cm }: { format: string; per: number; cm?: number }) {
  const { t, num } = useI18n();
  return (
    <section aria-labelledby="explain-h" className="rounded-[var(--radius-md)] bg-surface-2 px-4 py-4 ring-1 ring-line">
      <h3 id="explain-h" className="mb-2 text-[0.8125rem] font-semibold uppercase tracking-wide text-hint">
        {t("learn.explanation")} · {t(`format.${format as "text"}`)}
      </h3>
      {format === "diagram" ? (
        <div className="space-y-2">
          <p className="font-semibold">{t("explain.diagram", { per: num(per) })}</p>
          <ScaleBar n={cm && cm <= 12 ? cm : 4} per={per} />
        </div>
      ) : format === "practice" ? (
        <div className="space-y-2">
          <p className="font-semibold">{t("explain.practice", { per: num(per) })}</p>
          <SegmentBuilder per={per} />
        </div>
      ) : (
        <p className="prose-measure text-ink">{t("explain.text", { per: num(per) })}</p>
      )}
    </section>
  );
}
