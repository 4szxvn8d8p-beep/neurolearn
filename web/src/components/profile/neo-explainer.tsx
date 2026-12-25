"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, List, MessagesSquare } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { ExplainStep, ExplainParam } from "@/domain/learning/test-explanation";
import { Mascot } from "@/components/mascot/mascot";
import { Button } from "@/components/ui/button";

const FORMAT_PARAMS = new Set(["format", "preferred"]);

/** Turns one explanation step into text: format ids become their names, lists are joined. */
function useStepText() {
  const { t, tk } = useI18n();
  const fmt = (v: ExplainParam) => tk(`format.${String(v)}`);
  return (step: ExplainStep) => {
    const params: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(step.params)) {
      if (Array.isArray(v)) {
        const names = v.map((x) => (typeof x === "object" ? `${fmt(x.format)} ${x.correct}` : fmt(x)));
        params[k] = names.length > 1 ? `${names.slice(0, -1).join(", ")} ${t("test.explain.and")} ${names.at(-1)}` : (names[0] ?? "");
      } else params[k] = FORMAT_PARAMS.has(k) ? fmt(v) : (v as string | number);
    }
    return tk(`test.explain.${step.key}`, params);
  };
}

function Bubble({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative rounded-[var(--radius-lg)] rounded-bl-sm border-2 border-line bg-surface px-5 py-4 text-[1.0625rem] leading-relaxed shadow-[var(--shadow-card)]", className)}>
      {children}
    </div>
  );
}

/** Neo tells the learner, step by step, how the start format came about and why. */
export function NeoExplainer({ steps }: { steps: ExplainStep[] }) {
  const { t } = useI18n();
  const text = useStepText();
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  if (!steps.length) return null;
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;

  return (
    <section aria-labelledby="neo-explain" className="relative isolate overflow-hidden rounded-[var(--radius-lg)] border-2 border-[#d9cff5] bg-grape-soft p-5 shadow-[0_3px_0_#d9cff5] sm:p-7" data-testid="neo-explainer">
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 -z-10 size-36 rounded-full bg-white/60" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="neo-explain" className="flex items-center gap-2 text-[1.25rem] font-black">
          <MessagesSquare className="size-5 text-grape" aria-hidden />
          {t("test.explain.title")}
        </h2>
        <Button variant="ghost" size="sm" onClick={() => setAll((v) => !v)} aria-pressed={all}>
          <List aria-hidden />
          {all ? t("test.explain.showSteps") : t("test.explain.showAll")}
        </Button>
      </div>

      {all ? (
        <div className="mt-5 flex gap-4">
          <Mascot mood="happy" size={72} className="hidden shrink-0 self-start sm:block" />
          <ol className="min-w-0 space-y-3">
            {steps.map((s) => (
              <li key={s.key}>
                <Bubble>{text(s)}</Bubble>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="mt-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <Mascot key={`${i}-${step.mood}`} mood={step.mood} size={104} label={t("mascot.label")} className="shrink-0 self-center sm:self-end" />
            <Bubble className="animate-bubble-in min-h-28 flex-1" key={step.key}>
              <p aria-live="polite">{text(step)}</p>
            </Bubble>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5" aria-hidden>
              {steps.map((s, k) => (
                <span key={s.key} className={cn("h-2 rounded-full transition-[width,background-color]", k === i ? "w-6 bg-grape" : k < i ? "w-2 bg-grape/50" : "w-2 bg-ink/15")} />
              ))}
            </div>
            <span className="sr-only">{t("test.explain.step", { n: i + 1, total: steps.length })}</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}>
                <ArrowLeft aria-hidden />
                {t("test.explain.back")}
              </Button>
              <Button size="sm" onClick={() => (last ? setAll(true) : setI((v) => v + 1))} data-testid="neo-next">
                {last ? t("test.explain.showAll") : t("test.explain.next")}
                {last ? <List aria-hidden /> : <ArrowRight aria-hidden />}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
