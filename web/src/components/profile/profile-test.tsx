"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Accessibility, Brain, Calculator, Check, Clock, HelpCircle, Pause, Play, Timer, Volume2, VolumeX } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Mascot } from "@/components/mascot/mascot";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { NETWORKS, formatsForMode, type NetworkId, type TestMode } from "@/domain/learning/networks";
import { FORMATS } from "@/domain/learning/decision";
import { makeSum, testMinutes, testQuestionCount, type TestPlan } from "@/domain/learning/age";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { ErrorState, Spinner } from "@/components/ui/state";
import { ConfidenceScale } from "@/components/ui/confidence";
import { Field, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import type { RunState } from "@/types/api";
import { LearnMaterial, ThemeBadge } from "./test-material";
import { TestResult } from "./test-result";

/** Facts shown between the experiments in turn; "forgetting" belongs to the pause. */
const BRAIN_FACTS = ["retrieval", "workingMemory"] as const;

/** Countdown that stops while paused or while the tab is hidden. */
function useCountdown(seconds: number, paused: boolean, onDone: () => void) {
  const [left, setLeft] = useState(seconds);
  const done = useRef(false);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      setLeft((l) => Math.max(0, l - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [paused]);
  useEffect(() => {
    if (left === 0 && !done.current) {
      done.current = true;
      onDone();
    }
  }, [left, onDone]);
  return left;
}

type Q = RunState["questions"][number];

function TrialQuestion({ q, runId, onAnswered, index, total, faces }: { q: Q; runId: string; onAnswered: (s: RunState) => void; index: number; total: number; faces: boolean }) {
  const { t, tk } = useI18n();
  const [choice, setChoice] = useState<string | null>(q.answered);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const shown = useRef(0);
  useEffect(() => {
    shown.current = performance.now();
  }, []);
  const n = NETWORKS[q.network as NetworkId];
  const text = t(`test.q.${q.item as "start"}`, { second: tk(`station.${n.route[1]}`) });
  const submit = async () => {
    if (!choice) {
      setErr("error.answer_required");
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ state: RunState }>("/api/profile/trials", {
        json: { runId, network: q.network, item: q.item, phase: q.phase, choice, confidence, elapsedMs: Math.round(performance.now() - shown.current) },
      });
      onAnswered(r.state);
    } catch (e) {
      setErr(e instanceof ApiError ? e.messageKey : "error.generic");
      setBusy(false);
    }
  };
  return (
    <form
      className="animate-fade-up space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      data-testid="trial-question"
      data-key={`${q.phase}-${q.network}-${q.item}`}
    >
      <fieldset disabled={busy}>
        <p className="mb-1 flex items-center gap-1.5 text-[0.875rem] font-semibold text-muted">
          <HelpCircle className="size-4" aria-hidden />
          {t("test.questionCount", { n: index, total })}
        </p>
        <legend className="sr-only">{text}</legend>
        <p aria-hidden className="text-[1.375rem] font-extrabold leading-snug sm:text-[1.5rem]">
          {text}
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {q.options.map((o, i) => (
            <label
              key={o}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border-2 px-4 py-3.5 text-[1.0625rem] font-bold transition-[border-color,background-color,transform] duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-brand active:translate-y-px",
                choice === o ? "border-brand bg-brand-soft text-brand-ink shadow-[0_3px_0_var(--color-brand)]" : "border-line bg-surface shadow-[0_3px_0_var(--color-line)] hover:border-line-strong",
              )}
            >
              <input type="radio" name={`${q.network}-${q.item}`} value={o} checked={choice === o} onChange={() => setChoice(o)} className="sr-only" />
              <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[0.8125rem] font-black", choice === o ? "bg-brand text-white" : "bg-ink/[0.06] text-ink-soft")}>
                {choice === o ? <Check className="size-4" /> : String.fromCharCode(65 + i)}
              </span>
              {tk(`station.${o}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <ConfidenceScale value={confidence} onChange={setConfidence} label={`${t("test.confidence")} (${t("test.confidenceOptional")})`} compact faces={faces} />
      {err ? (
        <p role="alert" className="font-medium text-danger">
          {tk(err)}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={busy} data-testid="trial-submit">
        {t("common.next")}
      </Button>
    </form>
  );
}

function LearnStep({ state, onState }: { state: RunState; onState: (s: RunState) => void }) {
  const { t, tk } = useI18n();
  const toast = useToast();
  const step = state.step as { type: "learn"; format: string; network: NetworkId; position: number };
  const [phase, setPhase] = useState<"learn" | "questions">(state.questions.some((q) => q.answered) ? "questions" : "learn");
  const [paused, setPaused] = useState(false);
  const toQuestions = useCallback(() => setPhase("questions"), []);
  const learnSeconds = state.plan.learnSeconds;
  const left = useCountdown(learnSeconds, paused || phase !== "learn", toQuestions);
  const format = state.run.accessibilitySwitch && step.format !== "text" ? "text" : step.format;
  const open = state.questions.find((q) => !q.answered);
  const openIndex = open ? state.questions.indexOf(open) + 1 : 0;

  const switchA11y = async () => {
    try {
      onState(await api<RunState>(`/api/profile/run/${state.run.id}/accessibility`, { json: {} }));
      toast(t("test.accessibilityDone"));
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-line bg-surface-2 px-5 py-3 sm:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <ThemeBadge id={step.network} />
          <p className="eyebrow">
            {t("test.experiment", { n: step.position, total: state.run.order.length })} <span aria-hidden>·</span> {phase === "learn" ? t("test.learnPhase") : t("test.questionPhase")}
          </p>
        </div>
        {phase === "learn" ? (
          <div className="flex items-center gap-2">
            <span
              className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.9375rem] font-bold tabular", left <= 10 ? "bg-sun text-ink" : "bg-ink/[0.06]")}
              role="timer"
              aria-live="off"
            >
              <Timer className="size-4" aria-hidden />
              {t("test.timeLeft", { s: left })}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
              {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
              {paused ? t("test.resume") : t("test.pause")}
            </Button>
          </div>
        ) : null}
      </div>
      {phase === "learn" ? (
        <div className="h-1.5 bg-ink/[0.06]" aria-hidden>
          <div className="h-full bg-sun transition-[width] duration-1000 ease-linear" style={{ width: `${(left / learnSeconds) * 100}%` }} />
        </div>
      ) : null}
      <div className="p-5 sm:p-8">
        {phase === "learn" ? (
          <>
            <h1 className="text-[1.625rem] font-black sm:text-[1.875rem]">{t(`test.formatTitle.${format as "text"}`)}</h1>
            <div className="relative mt-6 min-h-40">
              <div className={cn(paused && "pointer-events-none select-none opacity-0")} aria-hidden={paused}>
                {state.network ? <LearnMaterial format={format} id={state.network.id as NetworkId} paused={paused} /> : null}
              </div>
              {paused ? (
                <div className="absolute inset-0 grid place-items-center">
                  <Notice tone="info" role="status">
                    {t("test.paused")}
                  </Notice>
                </div>
              ) : null}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-3 border-t-2 border-line pt-5">
              <Button size="lg" onClick={toQuestions} disabled={paused} data-testid="learned">
                {t("test.ready")}
              </Button>
              {format !== "text" ? (
                <Button variant="ghost" onClick={switchA11y}>
                  <Accessibility aria-hidden />
                  {t("test.accessibility")}
                </Button>
              ) : null}
            </div>
          </>
        ) : open ? (
          <TrialQuestion key={`${open.network}-${open.item}`} q={open} runId={state.run.id} onAnswered={onState} index={openIndex} total={state.questions.length} faces={state.plan.faces} />
        ) : (
          <Spinner />
        )}
      </div>
    </Card>
  );
}

/** Neo explains a well-established memory effect between two experiments. */
function BrainBreak({ position, fact, onGo }: { position: number; fact: "retrieval" | "workingMemory"; onGo: () => void }) {
  const { t } = useI18n();
  return (
    <Card className="relative isolate animate-fade-up overflow-hidden p-6 sm:p-10">
      <span aria-hidden className="pointer-events-none absolute -right-14 -top-14 -z-10 size-48 rounded-full bg-grape-soft" />
      <span aria-hidden className="pointer-events-none absolute -bottom-8 left-1/3 -z-10 size-20 rounded-full border-[8px] border-sun/40" />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <Mascot mood="cheer" size={104} />
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-hint-soft px-3 py-1 text-[0.875rem] font-bold text-hint-ink">
            <Check className="size-4" aria-hidden />
            {t("test.brainDone", { n: position - 1 })}
          </p>
          <p className="eyebrow mt-4 flex items-center gap-1.5 text-grape">
            <Brain className="size-4" aria-hidden />
            {t("test.brainEyebrow")}
          </p>
          <h1 className="mt-1 text-[1.625rem] font-black leading-tight sm:text-[1.875rem]">{t(`test.brain.${fact}.title`)}</h1>
          <p className="prose-measure mt-2 text-ink-soft">{t(`test.brain.${fact}.text`)}</p>
          <Button size="lg" className="mt-6" onClick={onGo} data-testid="brain-next">
            {t("test.brainNext", { n: position })}
            <Play aria-hidden />
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** Distraction between learning and recall: quick sums that do not count anywhere. */
function PauseStep({ onGo, plan }: { onGo: () => void; plan: TestPlan }) {
  const { t } = useI18n();
  const left = useCountdown(plan.pauseSeconds, false, () => {});
  const [round, setRound] = useState(1);
  const [solved, setSolved] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const sum = useMemo(() => makeSum(round, plan.math), [round, plan.math]);
  const pick = (v: number) => {
    if (v === sum.r) {
      setSolved((n) => n + 1);
      setFeedback(t("test.mathRight"));
    } else setFeedback(t("test.mathWrong", { n: sum.r }));
    setRound((r) => r + 1);
  };
  return (
    <Card className="relative isolate overflow-hidden p-6 sm:p-10">
      <span aria-hidden className="pointer-events-none absolute -left-12 -top-12 -z-10 size-40 rounded-full bg-hint-soft" />
      <div className="text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-hint text-white">
          <Calculator className="size-7" aria-hidden />
        </span>
        <h1 className="mt-4 text-[1.75rem] font-black">{t("test.interruptionTitle")}</h1>
        <p className="prose-measure mx-auto mt-2 text-ink-soft">{t("test.interruptionText")}</p>
      </div>
      <div className="mx-auto mt-6 max-w-md rounded-[var(--radius-lg)] border-2 border-line bg-surface-2 p-5 text-center">
        <p className="text-[2.25rem] font-black tabular" aria-live="polite">
          {t("test.mathPrompt", { a: sum.a, b: sum.b, op: sum.op === "-" ? "−" : "+" })}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {sum.options.map((o) => (
            <Button key={`${round}-${o}`} variant="secondary" size="lg" className="text-[1.25rem] tabular" onClick={() => pick(o)}>
              {o}
            </Button>
          ))}
        </div>
        <p className="mt-3 min-h-6 text-[0.9375rem] font-semibold text-muted" aria-live="polite">
          {feedback ? `${feedback} · ${t("test.mathSolved", { n: solved })}` : null}
        </p>
      </div>
      <div className="mt-6 flex flex-col items-center gap-3">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-ink/[0.06] px-3 py-1 font-bold tabular" role="timer">
          <Clock className="size-4" aria-hidden />
          {t("test.timeLeft", { s: left })}
        </p>
        <Button size="lg" onClick={onGo} disabled={left > 0} data-testid="to-recall">
          {t("test.interruptionGo")}
        </Button>
      </div>
      <div className="mx-auto mt-8 flex max-w-xl items-start gap-3 rounded-[var(--radius-md)] bg-grape-soft p-4">
        <Brain className="mt-0.5 size-5 shrink-0 text-grape" aria-hidden />
        <p className="text-[0.9375rem]">
          <span className="font-bold">{t("test.brain.forgetting.title")}.</span> {t("test.brain.forgetting.text")}
        </p>
      </div>
    </Card>
  );
}

type StepKey = `w${number}` | "recall" | "survey";

function Stepper({ current, worlds }: { current: StepKey; worlds: number }) {
  const { t } = useI18n();
  const steps: Array<[StepKey, string]> = [
    ...Array.from({ length: worlds }, (_, i): [StepKey, string] => [`w${i + 1}`, t("test.stepWorld", { n: i + 1 })]),
    ["recall", t("test.stepRecall")],
    ["survey", t("test.stepSurvey")],
  ];
  const idx = steps.findIndex(([k]) => k === current);
  return (
    <ol className="flex items-center gap-1.5 sm:gap-2" aria-label={t("learn.progress")}>
      {steps.map(([k, label], i) => (
        <li key={k} className="flex min-w-0 flex-1 flex-col gap-1.5" aria-current={i === idx ? "step" : undefined}>
          <span className={cn("h-2 rounded-full", i < idx ? "bg-hint" : i === idx ? "bg-brand" : "bg-ink/[0.08]")} />
          <span className={cn("truncate text-[0.75rem] font-bold", i === idx ? "text-ink" : "text-muted", i !== idx && "max-sm:sr-only")}>
            {i < idx ? <span className="sr-only">✓ </span> : null}
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Intro({ onStart, plan }: { onStart: (mode: TestMode) => Promise<void>; plan: TestPlan }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<TestMode>("sound");
  const [busy, setBusy] = useState(false);
  const worlds = formatsForMode(mode).length;
  const steps = [
    { n: 1, title: t("test.introSteps.learn"), text: t("test.introSteps.learnText", { s: plan.learnSeconds }), cls: "bg-brand text-white" },
    { n: 2, title: t("test.introSteps.ask"), text: t("test.introSteps.askText", { n: plan.learnItems.length }), cls: "bg-hint text-white" },
    { n: 3, title: t("test.introSteps.recall"), text: t("test.introSteps.recallText", { n: plan.recallItems.length }), cls: "bg-grape text-white" },
  ];
  return (
    <Card className="overflow-hidden">
      <div className="relative isolate overflow-hidden bg-ink px-6 py-8 text-white sm:px-10 sm:py-10">
        <span aria-hidden className="pointer-events-none absolute -right-12 -top-16 -z-10 size-52 rounded-full bg-brand" />
        <span aria-hidden className="pointer-events-none absolute -bottom-10 right-40 -z-10 size-20 rounded-full bg-hint" />
        <span aria-hidden className="pointer-events-none absolute right-20 top-1/2 -z-10 size-5 rounded-full bg-sun" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Mascot mood="wave" size={110} interactive />
          <div className="min-w-0">
            <p className="eyebrow text-[#9fd8c9]">{t("test.introEyebrow")}</p>
            <h1 className="mt-1 text-[1.875rem] font-black leading-tight text-white sm:text-[2.375rem]">{t("test.introTitle")}</h1>
            <p className="prose-measure mt-2 text-white/85">{t("test.introLead")}</p>
          </div>
        </div>
      </div>
      <div className="space-y-6 p-6 sm:p-10">
        <ol className="grid gap-4 sm:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="rounded-[var(--radius-md)] border-2 border-line bg-surface-2 p-4">
              <span className={cn("grid size-9 place-items-center rounded-full text-[1rem] font-black", s.cls)}>{s.n}</span>
              <p className="mt-3 font-extrabold">{s.title}</p>
              <p className="mt-0.5 text-[0.9375rem] text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
        <fieldset>
          <legend className="font-extrabold">{t("test.mode.title")}</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(["sound", "silent"] as const).map((m) => {
              const on = mode === m;
              const Icon = m === "sound" ? Volume2 : VolumeX;
              const count = formatsForMode(m).length;
              return (
                <label
                  key={m}
                  data-testid={`mode-${m}`}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] border-2 p-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
                    on ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong",
                  )}
                >
                  <input type="radio" name="test-mode" value={m} checked={on} onChange={() => setMode(m)} className="sr-only" />
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", on ? "bg-brand text-white" : "bg-ink/[0.06] text-ink-soft")}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-extrabold">{t(`test.mode.${m}`)}</span>
                    <span className="block text-[0.9375rem] text-ink-soft">{t(`test.mode.${m}Text`)}</span>
                    <span className="mt-1 block text-[0.875rem] text-muted">{t("test.mode.facts", { n: testQuestionCount(plan, count), min: testMinutes(plan, count) })}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[0.9375rem] font-semibold text-ink-soft">{t("test.introFacts", { n: testQuestionCount(plan, worlds), min: testMinutes(plan, worlds) })}</p>
          <Button
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onStart(mode);
              setBusy(false);
            }}
            data-testid="intro-start"
          >
            {t("test.introStart")}
            <Play aria-hidden />
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Survey({ runId, formats, onDone }: { runId: string; formats: string[]; onDone: () => void }) {
  const { t, tk } = useI18n();
  const [preferred, setPreferred] = useState<string | null>(null);
  const [motivation, setMotivation] = useState<number | null>(null);
  const [concentration, setConcentration] = useState<number | null>(null);
  const [minutes, setMinutes] = useState("");
  const [methods, setMethods] = useState<string[]>([]);
  const [habits, setHabits] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const m = minutes.trim() ? Math.round(Number(minutes)) : null;
      if (m !== null && (!Number.isFinite(m) || m < 0 || m > 600)) throw new ApiError(400, "minutes", "error.minutes_invalid");
      await api("/api/profile", { method: "PATCH", json: { preferredFormat: preferred, motivation, concentration, studyMinutes: m, methods: methods.length ? methods : null, habits, onboarding: "done" } });
      await api(`/api/profile/run/${runId}/finish`, { json: {} });
      onDone();
    } catch (e) {
      setErr(e instanceof ApiError ? e.messageKey : "error.generic");
      setBusy(false);
    }
  };
  return (
    <Card className="p-5 sm:p-8">
      <h1 className="text-[1.75rem] font-bold">{t("test.surveyTitle")}</h1>
      <p className="prose-measure mt-2 text-muted">{t("test.surveyLead")}</p>
      <div className="mt-6 space-y-6">
        <div>
          <p className="mb-2 font-semibold">{t("test.preferred")}</p>
          <Segmented
            label={t("test.preferred")}
            value={preferred ?? "none"}
            onChange={(v) => setPreferred(v === "none" ? null : v)}
            options={[
              { value: "none", label: t("test.noAnswer") },
              // in the fixed order of the formats, not in the order of this run
              ...FORMATS.filter((f) => formats.includes(f)).map((f) => ({ value: f, label: t(`format.${f}`) })),
            ]}
          />
        </div>
        <ConfidenceScale compact value={motivation} onChange={setMotivation} label={t("test.motivation")} />
        <ConfidenceScale compact value={concentration} onChange={setConcentration} label={t("test.concentration")} />
        <Field id="study-min" label={t("test.studyMinutes")} optional={t("common.optional")}>
          <Input id="study-min" inputMode="numeric" className="max-w-32" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
        <fieldset>
          <legend className="mb-2 font-semibold">{t("test.methods")}</legend>
          <div className="flex flex-wrap gap-2">
            {(["reading", "sketching", "practice", "flashcards", "explaining", "summaries"] as const).map((m) => {
              const on = methods.includes(m);
              return (
                <label key={m} className={cn("inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-[0.9375rem] font-medium ring-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-brand", on ? "bg-brand-soft text-brand-ink ring-brand/30" : "ring-line-strong")}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => setMethods((xs) => (on ? xs.filter((x) => x !== m) : [...xs, m]))} />
                  {on ? <Check className="size-4" aria-hidden /> : null}
                  {t(`method.${m}`)}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div>
          <p className="mb-2 font-semibold">{t("test.habits")}</p>
          <Segmented
            label={t("test.habits")}
            value={habits ?? "none"}
            onChange={(v) => setHabits(v === "none" ? null : v)}
            options={[{ value: "none", label: t("test.noAnswer") }, ...(["daily", "few_per_week", "before_exams", "irregular"] as const).map((h) => ({ value: h, label: t(`habit.${h}`) }))]}
          />
        </div>
      </div>
      {err ? (
        <p role="alert" className="mt-4 font-medium text-danger">
          {tk(err)}
        </p>
      ) : null}
      <div className="mt-8 border-t border-line pt-5">
        <Button size="lg" onClick={submit} disabled={busy} data-testid="finish-test">
          {t("test.finish")}
        </Button>
      </div>
    </Card>
  );
}


export function ProfileTest() {
  const { t } = useI18n();
  const router = useRouter();
  const [state, setState] = useState<RunState | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [pauseOver, setPauseOver] = useState(false);
  const [started, setStarted] = useState(false);
  const [breaksSeen, setBreaksSeen] = useState<number[]>([]);
  const [finished, setFinished] = useState(false);

  const start = useCallback(async () => {
    setError(null);
    try {
      setState(await api<RunState>("/api/profile/run", { json: {} }));
      void api("/api/profile", { method: "PATCH", json: { onboarding: "in_progress" } }).catch(() => {});
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "generic", "error.generic"));
    }
  }, []);

  /** From the intro: fixes whether audio and video are part of this run. */
  const begin = useCallback(async (mode: TestMode) => {
    try {
      setState(await api<RunState>("/api/profile/run", { json: { mode } }));
      setStarted(true);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "generic", "error.generic"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start or resume the run once
    void start();
  }, [start]);

  if (finished) {
    return (
      <div className="mx-auto max-w-4xl">
        <TestResult />
      </div>
    );
  }
  if (error) return <ErrorState error={error} onRetry={start} />;
  if (!state) return <Spinner label={t("common.loading")} />;

  const step = state.step;
  const fresh = state.progress.answered === 0 && step.type === "learn" && step.position === 1;
  const showIntro = fresh && !started;
  const showBreak =
    step.type === "learn" && step.position > 1 && state.questions.every((q) => !q.answered) && !breaksSeen.includes(step.position);
  const current: StepKey =
    step.type === "learn" ? (`w${step.position}` as StepKey) : step.type === "pause" || step.type === "recall" ? "recall" : "survey";
  const recallOpen = state.questions.filter((q) => !q.answered);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {!showIntro ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-extrabold">{t("test.title")}</p>
            <Button variant="ghost" size="sm" onClick={() => router.push("/")}>
              {t("test.skipTest")}
            </Button>
          </div>
          <Stepper current={current} worlds={state.run.order.length} />
        </div>
      ) : null}
      {showIntro ? <Intro onStart={begin} plan={state.plan} /> : null}
      {!showIntro && showBreak && step.type === "learn" ? (
        <BrainBreak position={step.position} fact={BRAIN_FACTS[(step.position - 2) % BRAIN_FACTS.length]} onGo={() => setBreaksSeen((xs) => [...xs, step.position])} />
      ) : null}
      {!showIntro && !showBreak && step.type === "learn" ? <LearnStep key={`${step.network}`} state={state} onState={setState} /> : null}
      {step.type === "pause" && !pauseOver ? <PauseStep onGo={() => setPauseOver(true)} plan={state.plan} /> : null}
      {(step.type === "pause" && pauseOver) || step.type === "recall" ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b-2 border-line bg-surface-2 px-5 py-3 sm:px-8">
            <ThemeBadge id={step.network} />
            <p className="eyebrow">
              {t("test.recallTitle")} · {t("test.experiment", { n: step.position, total: state.run.order.length })}
            </p>
          </div>
          <div className="p-5 sm:p-8">
            {recallOpen.slice(0, 1).map((q) => (
              <TrialQuestion
                key={`${q.network}-${q.item}`}
                q={q}
                runId={state.run.id}
                onAnswered={setState}
                index={state.questions.indexOf(q) + 1}
                total={state.questions.length}
                faces={state.plan.faces}
              />
            ))}
          </div>
        </Card>
      ) : null}
      {step.type === "survey" ? <Survey runId={state.run.id} formats={state.run.order} onDone={() => setFinished(true)} /> : null}
      {step.type === "done" ? (
        <Card className="p-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <Mascot mood="cheer" size={96} />
            <Button size="lg" onClick={() => router.push("/profile")}>{t("test.result.toProfile")}</Button>
          </div>
        </Card>
      ) : null}
      {!showIntro && !showBreak && step.type === "learn" ? (
        <div className="flex items-end justify-center gap-3">
          <Mascot mood="think" size={48} animated={false} />
          <p className="mb-2 max-w-md rounded-[var(--radius-md)] rounded-bl-sm border-2 border-line bg-surface px-4 py-2 text-[0.875rem] text-muted">{t("test.intro")}</p>
        </div>
      ) : null}
    </div>
  );
}
