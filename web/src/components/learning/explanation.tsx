"use client";

import { useEffect, useState } from "react";
import { Minus, Pause, Play, Plus, RotateCcw, Square, Volume2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useSpeech } from "@/hooks/use-speech";
import { INTL } from "@/i18n";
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

/** The calculation rule in words a voice can read: "One inch on the map equals 2000 feet". */
function useSpokenRule(map: MapUnit) {
  const { t, tk, locale } = useI18n();
  // no thousands separator: voices read "2 000" as two numbers
  const per = new Intl.NumberFormat(INTL[locale], { useGrouping: false }).format(map.per);
  return t("explain.speech", { one: tk(`explain.one.${map.unit}`), per: `${per} ${tk(`explain.ground.${map.ground}`)}`, unit: tk(`explain.unit.${map.unit}`) });
}

function AudioExplanation({ map, text }: { map: MapUnit; text: string }) {
  const { t, locale } = useI18n();
  const speech = useSpeech(locale);
  const spoken = useSpokenRule(map);
  const [showText, setShowText] = useState(false);
  if (speech.voice === false) {
    return (
      <div className="space-y-2" data-testid="no-voice">
        <p className="text-[0.875rem] text-muted">{t("test.player.noVoice")}</p>
        <p className="prose-measure text-ink">{text}</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="font-semibold">{t("explain.listen")}</p>
      <Button onClick={() => (speech.speaking ? speech.stop() : speech.speak(spoken))} disabled={!speech.voice} data-testid="speak">
        {speech.speaking ? <Square aria-hidden /> : <Volume2 aria-hidden />}
        {speech.speaking ? t("test.player.pause") : t("test.player.play")}
      </Button>
      <div>
        <button type="button" onClick={() => setShowText((v) => !v)} aria-expanded={showText} className="text-[0.875rem] font-semibold text-brand hover:underline">
          {showText ? t("learn.hideTextAlt") : t("learn.textAlt")}
        </button>
        {showText ? <p className="mt-1 text-[0.9375rem] text-ink-soft">{text}</p> : null}
      </div>
    </div>
  );
}

const STEP_MS = 1300;

/** Short film: the distance grows segment by segment with a running total; the voice is optional. */
function VideoExplanation({ map, segments }: { map: MapUnit; segments: number }) {
  const { t, num, locale } = useI18n();
  const speech = useSpeech(locale);
  const spoken = useSpokenRule(map);
  const count = Math.max(1, Math.min(segments, 12));
  const [n, setN] = useState(0);
  const [playing, setPlaying] = useState(false);
  const running = playing && n < count;
  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setN((x) => x + 1), n === 0 ? 400 : STEP_MS);
    return () => clearTimeout(id);
  }, [running, n]);
  const toggle = () => {
    if (running) {
      setPlaying(false);
      speech.stop();
      return;
    }
    if (n === 0 || n >= count) {
      setN(0);
      speech.speak(spoken);
    }
    setPlaying(true);
  };
  const per = `${num(map.per)} ${map.ground}`;
  return (
    <div className="space-y-3" data-testid="scale-film">
      <p className="font-semibold">{t("explain.watch")}</p>
      <div role="img" aria-label={`${t("explain.filmLabel")} ${t("explain.count", { n: count, per, total: `${num(count * map.per)} ${map.ground}` })}`} className="overflow-hidden rounded-[var(--radius-md)] border-2 border-line bg-surface">
        <div className="flex min-h-24 items-end gap-1 px-4 pb-3 pt-6">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="min-w-0 flex-1" aria-hidden>
              {i < n ? (
                <div className={cn("motion-safe:animate-pop-in flex h-12 items-center justify-center overflow-hidden rounded-[6px] text-[0.8125rem] font-bold tabular", i % 2 === 0 ? "bg-hint text-white" : "bg-hint-soft text-hint-ink")}>{count <= 6 ? per : null}</div>
              ) : (
                <div className="h-12 rounded-[6px] border-2 border-dashed border-line-strong" />
              )}
              <p className="mt-1 text-center text-[0.75rem] font-semibold text-muted">
                {i + 1} {count <= 8 ? map.unit : null}
              </p>
            </div>
          ))}
        </div>
        <p className="min-h-10 bg-ink px-4 py-2 text-center text-[1.0625rem] font-bold text-white tabular" aria-hidden>
          {n > 0 ? t("explain.count", { n, per, total: `${num(n * map.per)} ${map.ground}` }) : null}
        </p>
      </div>
      <Button onClick={toggle} data-testid="film-play">
        {running ? <Pause aria-hidden /> : n >= count ? <RotateCcw aria-hidden /> : <Play aria-hidden />}
        {running ? t("test.player.pause") : n >= count ? t("test.player.again") : t("test.player.play")}
      </Button>
    </div>
  );
}

export function Explanation({ format, map, segments }: { format: string; map: MapUnit; segments?: number }) {
  const { t, tk, num } = useI18n();
  const params = { map: `1 ${map.unit}`, per: `${num(map.per)} ${map.ground}` };
  const text = t("explain.text", { ...params, unit: tk(`explain.unit.${map.unit}`) });
  return (
    <section aria-labelledby="explain-h" className="rounded-[var(--radius-md)] bg-surface-2 px-4 py-4 ring-1 ring-line">
      <h2 id="explain-h" className="mb-2 text-[0.8125rem] font-semibold uppercase tracking-wide text-hint">
        {t("learn.explanation")} · {t(`format.${format as "text"}`)}
      </h2>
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
      ) : format === "audio" ? (
        <AudioExplanation map={map} text={text} />
      ) : format === "video" ? (
        <VideoExplanation map={map} segments={segments ?? 4} />
      ) : (
        <p className="prose-measure text-ink">{text}</p>
      )}
    </section>
  );
}
