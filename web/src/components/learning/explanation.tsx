"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** One map unit (1 cm or 1 inch) stands for `per` ground units. */
export type MapUnit = { unit: "cm" | "in"; per: number; ground: string };

/**
 * Segment bar like the mockup: each block is one map unit and stands for
 * `map.per` ground units. Purely illustrative, with a text alternative.
 */
export function ScaleBar({ n, map, highlight }: { n: number; map: MapUnit; highlight?: number }) {
  const { t, num } = useI18n();
  const [showText, setShowText] = useState(false);
  const params = { map: `1 ${map.unit}`, per: `${num(map.per)} ${map.ground}` };
  const count = Math.max(1, Math.min(n, 12));
  return (
    <figure className="space-y-2">
      <div role="img" aria-label={t("explain.sketchAlt", { n: count, ...params })} className="flex flex-wrap gap-1.5">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            aria-hidden
            className={cn(
              "flex h-12 min-w-[4.5rem] flex-1 basis-[4.5rem] items-center justify-center rounded-[6px] text-[0.9375rem] font-bold tabular sm:max-w-[9rem]",
              (highlight ?? count) > i ? (i % 2 === 0 ? "bg-hint text-white" : "bg-hint-soft text-hint-ink") : "bg-ink/[0.05] text-subtle",
            )}
          >
            {params.per}
          </div>
        ))}
      </div>
      <figcaption>
        <button type="button" onClick={() => setShowText((v) => !v)} aria-expanded={showText} className="text-[0.875rem] font-semibold text-brand hover:underline">
          {showText ? t("learn.hideTextAlt") : t("learn.textAlt")}
        </button>
        {showText ? <p className="mt-1 text-[0.9375rem] text-ink-soft">{t("explain.sketchAlt", { n: count, ...params })}</p> : null}
      </figcaption>
    </figure>
  );
}

/** Interactive variant: the learner lays segments and sees the running total. */
function SegmentBuilder({ map }: { map: MapUnit }) {
  const { t, num } = useI18n();
  const [n, setN] = useState(1);
  return (
    <div className="space-y-3">
      <ScaleBar n={n} map={map} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setN((x) => Math.max(1, x - 1))} disabled={n <= 1} aria-label={t("explain.removeSegment")}>
          <Minus aria-hidden />
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setN((x) => Math.min(12, x + 1))} disabled={n >= 12}>
          <Plus aria-hidden />
          {t("explain.addSegment")}
        </Button>
        <p className="text-[1.0625rem] font-bold tabular" aria-live="polite">
          {t("explain.segments", { n })}: {n} × {num(map.per)} {map.ground} = {num(n * map.per)} {map.ground}
        </p>
      </div>
    </div>
  );
}

export function Explanation({ format, map, segments }: { format: string; map: MapUnit; segments?: number }) {
  const { t, tk, num } = useI18n();
  const params = { map: `1 ${map.unit}`, per: `${num(map.per)} ${map.ground}` };
  return (
    <section aria-labelledby="explain-h" className="rounded-[var(--radius-md)] bg-surface-2 px-4 py-4 ring-1 ring-line">
      <h3 id="explain-h" className="mb-2 text-[0.8125rem] font-semibold uppercase tracking-wide text-hint">
        {t("learn.explanation")} · {t(`format.${format as "text"}`)}
      </h3>
      {format === "diagram" ? (
        <div className="space-y-2">
          <p className="font-semibold">{t("explain.diagram", params)}</p>
          <ScaleBar n={segments ?? 4} map={map} />
        </div>
      ) : format === "practice" ? (
        <div className="space-y-2">
          <p className="font-semibold">{t("explain.practice", params)}</p>
          <SegmentBuilder map={map} />
        </div>
      ) : (
        <p className="prose-measure text-ink">{t("explain.text", { ...params, unit: tk(`explain.unit.${map.unit}`) })}</p>
      )}
    </section>
  );
}
