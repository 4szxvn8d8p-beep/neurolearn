"use client";

import { AlignLeft, ArrowRight, BookOpenText, Brain, Check, CircleCheck, CloudSun, Dices, Ear, Hand, Image as ImageIcon, Library, ListOrdered, Plus, Type, Volume2, X, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

import type { Format } from "@/domain/learning/decision";

const WHY: Record<Format, { icons: [LucideIcon, LucideIcon, LucideIcon]; join: "plus" | "arrow"; tone: string; soft: string }> = {
  text: { icons: [AlignLeft, BookOpenText, ListOrdered], join: "arrow", tone: "text-brand", soft: "bg-brand-soft" },
  diagram: { icons: [Type, ImageIcon, Brain], join: "plus", tone: "text-hint", soft: "bg-hint-soft" },
  audio: { icons: [Ear, Brain, ListOrdered], join: "arrow", tone: "text-grape", soft: "bg-grape-soft" },
  video: { icons: [ImageIcon, Volume2, Brain], join: "plus", tone: "text-[#b0325f]", soft: "bg-coral-soft" },
  practice: { icons: [Hand, CircleCheck, Brain], join: "arrow", tone: "text-warm", soft: "bg-warm-soft" },
};

/** "Why might this work for you?" as three pictures: e.g. word + picture → two ways to remember. */
export function WhyVisual({ format }: { format: Format }) {
  const { t, tk } = useI18n();
  const w = WHY[format];
  const caps = ["a", "b", "c"].map((k) => tk(`test.result.visual.why.${format}.${k}`));
  const Join = ({ last }: { last: boolean }) =>
    last || w.join === "arrow" ? <ArrowRight className="size-6 shrink-0 text-subtle max-sm:rotate-90" aria-hidden /> : <Plus className="size-6 shrink-0 text-subtle" aria-hidden />;

  return (
    <section className="rounded-[var(--radius-lg)] border-2 border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6" aria-labelledby="why-title" data-testid="why-visual">
      <h2 id="why-title" className="text-[1.1875rem] font-extrabold">
        {t("test.result.visual.whyTitle", { way: tk(`test.result.visual.way.${format}`) })}
      </h2>
      <ol className="mt-5 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        {w.icons.map((Icon, i) => (
          <li key={i} className="contents">
            {i > 0 ? <Join last={i === 2} /> : null}
            <div className={cn("flex w-full max-w-[200px] flex-col items-center gap-2 rounded-[var(--radius-md)] px-3 py-4 text-center sm:w-44", i === 2 ? "border-2 border-current bg-surface" : w.soft, w.tone)}>
              <span className={cn("grid size-14 place-items-center rounded-full", i === 2 ? w.soft : "bg-surface")}>
                <Icon className="size-7" aria-hidden />
              </span>
              <span className="text-[0.9375rem] font-extrabold leading-tight text-ink">{caps[i]}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-center text-[0.875rem] text-muted">
        <span className={cn("mr-1.5 rounded-full px-2 py-0.5 font-bold", w.soft, w.tone)}>{tk(`test.result.visual.why.${format}.term`)}</span>
        {t("test.result.visual.whyNote")}
      </p>
    </section>
  );
}

/** "Am I a visual learner?" – answered visually: no fixed type, but a result for today and this topic. */
export function MythVisual({ format, questions }: { format: Format | null; questions: number }) {
  const { t, tk } = useI18n();
  const type = tk(`test.result.visual.type.${format ?? "diagram"}`);
  const factors: Array<[LucideIcon, string]> = [
    [Library, t("test.result.visual.factor.topic")],
    [CloudSun, t("test.result.visual.factor.day")],
    [Dices, t("test.result.visual.factor.chance", { n: questions })],
  ];
  return (
    <section className="rounded-[var(--radius-lg)] border-2 border-[#d9cff5] bg-grape-soft p-5 shadow-[0_3px_0_#d9cff5] sm:p-6" aria-labelledby="myth-title" data-testid="myth-visual">
      <h2 id="myth-title" className="text-[1.1875rem] font-extrabold">
        {t("test.result.visual.mythQuestion", { type })}
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[var(--radius-md)] border-2 border-line bg-surface p-4">
          <p className="flex items-center gap-2 font-extrabold">
            <span className="grid size-8 place-items-center rounded-full bg-coral text-white">
              <X className="size-5" aria-hidden />
            </span>
            {t("test.result.visual.mythNo")}
          </p>
          <p className="mt-2 text-[1.0625rem] font-bold text-subtle line-through decoration-coral decoration-[3px]">{type}</p>
          <p className="mt-1.5 text-[0.9375rem] text-ink-soft">{t("test.result.visual.mythNoText")}</p>
        </div>
        <div className="rounded-[var(--radius-md)] border-2 border-line bg-surface p-4">
          <p className="flex items-center gap-2 font-extrabold">
            <span className="grid size-8 place-items-center rounded-full bg-hint text-white">
              <Check className="size-5" aria-hidden />
            </span>
            {t("test.result.visual.mythYes")}
          </p>
          <p className="mt-2 text-[0.9375rem] text-ink-soft">{format ? t("test.result.visual.mythYesText", { format: tk(`format.${format}`) }) : t("test.result.visual.headlineTie")}</p>
          <p className="mt-1.5 text-[0.9375rem] text-ink-soft">{t("test.result.visual.mythMix")}</p>
        </div>
      </div>
      <p className="mt-4 text-[0.875rem] font-bold">{t("test.result.visual.factorsTitle")}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {factors.map(([Icon, label]) => (
          <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-[0.875rem] font-semibold">
            <Icon className="size-4 text-grape" aria-hidden />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
