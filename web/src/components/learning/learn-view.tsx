"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { withBase } from "@/lib/base-path";
import { useRouteParams } from "@/lib/route-params";
import { ArrowRight, CalendarDays, Check, ChevronLeft, CircleCheck, CircleX, ExternalLink, FileSearch, Lightbulb, Eye, ListChecks, Repeat2, ShieldCheck } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { ErrorState } from "@/components/ui/state";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { Segmented } from "@/components/ui/segmented";
import { ConfidenceScale } from "@/components/ui/confidence";
import { useToast } from "@/components/ui/toast";
import { CoachPanel } from "@/components/coach/coach-panel";
import { MoveReviewDialog } from "@/components/areas/reviews-tab";
import { Explanation, ScaleBar } from "./explanation";
import { FORMATS } from "@/domain/learning/decision";
import { useSpeech } from "@/hooks/use-speech";
import { FormatIcon } from "./format-icon";
import type { AttemptResult, SessionView } from "@/types/api";
import { Mascot } from "@/components/mascot/mascot";
import { notifyGame, useGame } from "@/components/game/game-provider";
import { LevelBar } from "@/components/game/game-ui";
import { XP } from "@/domain/gamification";
import { parseAnswerNumber, type Unit } from "@/domain/learning";
import { quoted } from "@/i18n";
import { textLang } from "@/lib/text-lang";
import { BLANK } from "@/domain/practice/cloze";

/** Neo reacts to an answer. Plain encouragement only: never extra hints. */
function NeoFeedback({ correct, sure, position, cards }: { correct: boolean; sure: boolean; position: number; cards: boolean }) {
  const { t, list } = useI18n();
  const lines = list(correct ? "mascot.correct" : "mascot.wrong");
  const text = !correct && cards ? t("cards.wrong") : !correct && sure ? t("mascot.sureWrong") : lines[(position - 1) % Math.max(1, lines.length)];
  return (
    <div className="flex items-end gap-3">
      <Mascot mood={correct ? "happy" : "encourage"} size={52} />
      <p className="relative mb-1.5 rounded-[var(--radius-md)] rounded-bl-sm border border-line bg-surface px-4 py-2 font-semibold">{text}</p>
    </div>
  );
}

type Source = { documentId: string; documentName: string; pageNo: number; chunkId: number } | null;
type Step = { key: string; params: Record<string, number | string> };
type PublicQ = {
  id: string;
  position: number;
  kind: "choice" | "number" | "match" | "item";
  promptKey?: string;
  itemId?: string;
  itemOrigin?: "cloze" | "model";
  prompt?: string;
  params?: Record<string, number | string>;
  options?: Array<{ id: string; value?: number; unit?: Unit; label?: string }>;
  unit?: Unit;
  left?: Array<{ id: string; value: number; unit: Unit }>;
  right?: Array<{ id: string; value: number; unit: Unit }>;
  source?: Source;
  helpUsed: string[];
  attempt: Feedback | null;
};
type Feedback = {
  answer: Record<string, unknown>;
  correct: boolean;
  confidence: number | null;
  assisted: boolean;
  expected: Record<string, unknown>;
  solution: { steps?: Step[]; quote?: string; source?: Source; correctLabel?: string };
  misconception: string | null;
};
type HelpOut = { kind: "hint"; hintKey: string; hintParams?: Record<string, string> } | { kind: "evidence"; quote: string; source: Source } | { kind: "solution"; expected: Record<string, unknown>; steps: Step[]; correctLabel: string | null };


/** Map length of a task in whole segments for the sketch (none for half inches or long distances). */
function mapLength(q: PublicQ): number | undefined {
  const n = q.params?.cm ?? q.params?.in;
  return typeof n === "number" && Number.isInteger(n) && n <= 12 ? n : undefined;
}

function useFmt() {
  const { num, tk } = useI18n();
  const qty = (v: number, u: string) => `${num(v)} ${u}`;
  const params = (p: Record<string, number | string> = {}) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "number" ? num(v) : v]));
  const prompt = (q: PublicQ) => (q.kind === "item" ? q.prompt ?? "" : tk(q.promptKey ?? "", params(q.params)));
  const answerText = (q: PublicQ, a: Record<string, unknown>): string => {
    if (q.kind === "choice") {
      const o = q.options?.find((x) => x.id === a.optionId);
      return o ? qty(o.value!, o.unit!) : "–";
    }
    if (q.kind === "item") return q.options?.[Number(a.index)]?.label ?? "–";
    if (q.kind === "number") return typeof a.value === "number" ? qty(a.value, q.unit!) : "–";
    const pairs = (a.pairs ?? {}) as Record<string, string>;
    return (q.left ?? [])
      .map((l) => {
        const r = q.right?.find((x) => x.id === pairs[l.id]);
        return `${qty(l.value, l.unit)} → ${r ? qty(r.value, r.unit) : "?"}`;
      })
      .join(" · ");
  };
  return { qty, params, prompt, answerText };
}

function Steps({ steps, title }: { steps: Step[]; title?: string }) {
  const { tk } = useI18n();
  const { params } = useFmt();
  if (!steps?.length) return null;
  return (
    <div>
      {title ? <p className="mb-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{title}</p> : null}
      <ol className="space-y-1">
        {steps.map((s, i) => (
          <li key={i} className="text-[1.0625rem] font-semibold tabular text-ink">
            {tk(s.key, params(s.params))}
          </li>
        ))}
      </ol>
    </div>
  );
}

function SourceLinks({ areaId, source, quote }: { areaId: string; source: Source | undefined; quote?: string }) {
  const { t } = useI18n();
  if (!source) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem]">
      <Link
        href={`/areas/${areaId}/documents/${source.documentId}?page=${source.pageNo}&chunk=${source.chunkId}${quote ? `&q=${encodeURIComponent(quote)}` : ""}`}
        className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
      >
        <FileSearch className="size-4" aria-hidden />
        {source.documentName}
      </Link>
      <a href={withBase(`/api/documents/${source.documentId}/file#page=${source.pageNo}`)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
        <ExternalLink className="size-4" aria-hidden />
        {t("common.openPage", { page: source.pageNo })}
      </a>
    </div>
  );
}

export function LearnView({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = useRouteParams(params);
  const { t } = useI18n();
  const { data, error, reload, setData } = useApi<SessionView>(`/api/sessions/${sessionId}`);
  if (error) {
    return (
      <div className="space-y-4">
        <ErrorState error={error} onRetry={error.status === 404 ? undefined : reload} />
        <Link href="/" className="font-semibold text-brand hover:underline">
          ← {t("nav.today")}
        </Link>
      </div>
    );
  }
  if (!data) return <PageSkeleton />;
  return <Session view={data} onView={(v) => setData(v)} reload={reload} />;
}

function Session({ view, onView, reload }: { view: SessionView; onView: (v: SessionView) => void; reload: () => Promise<void> }) {
  const { t, tk, locale } = useI18n();
  const toast = useToast();
  const qs = view.questions as unknown as PublicQ[];
  const firstOpen = qs.findIndex((q) => !q.attempt);
  const [index, setIndex] = useState(firstOpen >= 0 ? firstOpen : qs.length);
  const [coachOpen, setCoachOpen] = useState(false);
  const done = index >= qs.length;
  const q = qs[Math.min(index, qs.length - 1)];

  const switchFormat = async (f: string) => {
    if (f === view.session.format) return;
    try {
      onView(await api<SessionView>(`/api/sessions/${view.session.id}/format`, { json: { format: f } }));
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    }
  };

  // without a voice on the device, "audio" would really be the text version: use text, so the
  // format comparison never counts something the learner did not hear
  const noVoice = useSpeech(locale).voice === false;
  const silentAudio = noVoice && !done && !view.session.cards && view.session.kind === "now" && view.session.format === "audio";
  const switched = useRef(false);
  useEffect(() => {
    if (!silentAudio || switched.current) return;
    switched.current = true;
    void switchFormat("text").then(() => toast(t("test.player.noVoice")));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per session
  }, [silentAudio]);

  const variantBadge: Record<string, string> = {
    review: t("learn.reviewBadge"),
    contrast: t("learn.contrastBadge"),
    simplify: t("learn.simplifyBadge"),
    transfer: t("learn.transferBadge"),
    retry_unaided: t("learn.retryBadge"),
    switch_format: t("learn.switchBadge"),
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/areas/${view.area.id}?tab=topics`} className="inline-flex items-center gap-1 text-[0.9375rem] font-semibold text-brand hover:underline">
          <ChevronLeft className="size-4" aria-hidden />
          {t("learn.backToArea")}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {variantBadge[view.session.variant] ? <Badge tone="brand">{variantBadge[view.session.variant]}</Badge> : null}
          {view.session.simulated ? <Badge tone="warn">{t("learn.simulatedBadge")}</Badge> : null}
          {view.session.prepared ? <Badge tone="warn">{t("learn.preparedBadge")}</Badge> : null}
          {!done && !view.session.cards ? (
            <Segmented
              size="sm"
              label={t("format.current")}
              value={view.session.format}
              onChange={switchFormat}
              options={FORMATS.map((f) => ({ value: f, label: t(`format.${f}`), disabled: f === "audio" && noVoice }))}
            />
          ) : null}
        </div>
      </div>
      {view.session.formatSwitched ? <Notice tone="info">{t("format.switchedNote")}</Notice> : null}

      <div className="grid gap-5 min-[960px]:grid-cols-[minmax(0,1.75fr)_minmax(320px,1fr)]">
        <div className={cn("min-w-0", coachOpen && "hidden min-[960px]:block")}>
          {done ? (
            <Summary view={view} qs={qs} reload={reload} />
          ) : (
            <QuestionCard key={q.id} view={view} q={q} total={qs.length} onAnswered={() => void reload()} onNext={() => setIndex((i) => i + 1)} />
          )}
          {/* progress dots */}
          <ol aria-label={t("learn.progress")} className="mt-4 flex justify-center gap-2">
            {qs.map((x, i) => (
              <li key={x.id}>
                <span
                  className={cn(
                    "block size-2.5 rounded-full",
                    x.attempt ? (x.attempt.correct ? "bg-hint" : "bg-warm") : i === index ? "bg-brand" : "bg-ink/15",
                  )}
                  role="img"
                  aria-label={`${t("learn.taskOf", { a: i + 1, b: qs.length })}: ${x.attempt ? (x.attempt.correct ? t("learn.correct") : t("learn.wrong")) : "–"}`}
                />
              </li>
            ))}
          </ol>
        </div>
        <aside className={cn("space-y-4", !coachOpen && "hidden min-[960px]:block")}>
          <CoachPanel
            areaId={view.area.id}
            areaTitle={view.area.title}
            topicId={view.topic.id}
            questionId={!done && !q.attempt ? q.id : null}
            onAssisted={() => void reload()}
            onClose={() => setCoachOpen(false)}
            className="min-[960px]:sticky min-[960px]:top-24 min-[960px]:max-h-[calc(100dvh-8rem)]"
          />
        </aside>
        {!coachOpen ? (
          <Button variant="soft" className="min-[960px]:hidden" onClick={() => setCoachOpen(true)}>
            {t("coach.openCoach")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function QuestionCard({ view, q, total, onAnswered, onNext }: { view: SessionView; q: PublicQ; total: number; onAnswered: () => void; onNext: () => void }) {
  const { t, tk, num, locale } = useI18n();
  const { prompt, answerText, qty } = useFmt();
  const [choice, setChoice] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [confidence, setConfidence] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<Feedback | null>(q.attempt);
  const [help, setHelp] = useState<HelpOut[]>([]);
  const [assisted, setAssisted] = useState(q.helpUsed.length > 0);
  // created on the first submit and reused for retries, so a double click or a resend is idempotent
  const requestId = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  // active processing time: pauses while the tab is hidden
  const elapsed = useRef(0);
  const since = useRef<number | null>(null);
  useEffect(() => {
    since.current = performance.now();
    heading.current?.focus();
    const vis = () => {
      if (document.hidden && since.current !== null) {
        elapsed.current += performance.now() - since.current;
        since.current = null;
      } else if (!document.hidden && since.current === null) since.current = performance.now();
    };
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, []);

  const segments = mapLength(q);

  const answer = useMemo((): Record<string, unknown> | null => {
    if (q.kind === "choice") return choice ? { optionId: choice } : null;
    if (q.kind === "item") return choice !== null ? { index: Number(choice) } : null;
    if (q.kind === "number") {
      const n = parseAnswerNumber(value, locale);
      return n === null ? null : { value: n };
    }
    const complete = (q.left ?? []).every((l) => pairs[l.id]);
    return complete ? { pairs } : null;
  }, [q, choice, value, pairs, locale]);

  const submit = async () => {
    if (!answer) {
      setErr(q.kind === "number" ? "error.number_required" : "error.answer_required");
      return;
    }
    setErr(null);
    setBusy(true);
    requestId.current ??= crypto.randomUUID();
    const ms = elapsed.current + (since.current !== null ? performance.now() - since.current : 0);
    try {
      const r = await api<AttemptResult>("/api/attempts", { json: { requestId: requestId.current, questionId: q.id, answer, confidence, elapsedMs: Math.round(ms) } });
      setResult(r as unknown as Feedback);
      onAnswered();
      requestAnimationFrame(() => feedbackRef.current?.focus());
    } catch (e) {
      setErr(e instanceof ApiError ? e.messageKey : "error.generic");
      if (e instanceof ApiError && e.code === "already_answered") onAnswered();
    } finally {
      setBusy(false);
    }
  };

  const askHelp = async (kind: HelpOut["kind"]) => {
    try {
      const r = await api<HelpOut & { assisted: boolean }>(`/api/questions/${q.id}/help`, { json: { kind } });
      setHelp((h) => [...h.filter((x) => x.kind !== kind), r]);
      if (r.assisted) setAssisted(true);
    } catch (e) {
      setErr(e instanceof ApiError ? e.messageKey : "error.generic");
    }
  };

  const locked = !!result || busy;
  const expectedText = (exp: Record<string, unknown>) => answerText(q, exp);

  return (
    <Card className="p-5 sm:p-8">
      <p className="eyebrow">
        {view.area.title} <span aria-hidden>/</span> {t("learn.taskOf", { a: q.position, b: total })}
      </p>
      <h1 ref={heading} tabIndex={-1} className="mt-3 text-[1.625rem] font-bold leading-tight focus:outline-none sm:text-[2rem]">
        {q.itemOrigin === "cloze" ? <ClozeText text={prompt(q)} quote={q.attempt?.solution.quote ?? prompt(q)} /> : prompt(q)}
      </h1>
      {q.itemOrigin === "cloze" ? <p className="mt-2 text-[1.0625rem] text-ink-soft">{t("learn.fillBlank")}</p> : null}
      {view.facts ? <p className="mt-2 text-[1.0625rem] text-ink-soft">{t("learn.mapContext", { d: num(view.facts.denominator) })}</p> : null}

      {/* reviews test retention: no explanation before the answer */}
      {view.facts && !result && view.session.kind !== "review" ? (
        <div className="mt-5">
          <Explanation format={view.session.format} map={view.facts.map} segments={segments} />
        </div>
      ) : null}

      <form
        className="mt-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!result) void submit();
        }}
      >
        <fieldset disabled={locked} className="min-w-0">
          <legend className="sr-only">{t("learn.yourAnswer")}</legend>
          {q.kind === "choice" || q.kind === "item" ? (
            <div role="radiogroup" aria-label={t("learn.yourAnswer")} className="grid gap-2 sm:grid-cols-2">
              {(q.options ?? []).map((o, i) => {
                const id = q.kind === "item" ? String(i) : o.id;
                const on = choice === id;
                return (
                  <label
                    key={id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border-2 px-4 py-3 text-[1.0625rem] font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-brand has-[:focus-visible]:outline-offset-2",
                      on ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface hover:border-line-strong",
                    )}
                  >
                    <input type="radio" name={`q-${q.id}`} className="size-4.5 accent-[var(--color-brand)]" checked={on} onChange={() => setChoice(id)} />
                    <span className="tabular">{q.kind === "item" ? o.label : qty(o.value!, o.unit!)}</span>
                  </label>
                );
              })}
            </div>
          ) : null}
          {q.kind === "number" ? (
            <div className="flex max-w-xs items-center gap-2">
              <label htmlFor={`num-${q.id}`} className="sr-only">
                {t("learn.yourAnswer")}
              </label>
              <Input id={`num-${q.id}`} inputMode="decimal" autoComplete="off" placeholder={t("learn.numberPlaceholder")} value={value} onChange={(e) => setValue(e.target.value)} className="text-[1.125rem] font-semibold tabular" aria-invalid={!!err} />
              <span className="text-[1.125rem] font-semibold text-ink-soft">{q.unit}</span>
            </div>
          ) : null}
          {q.kind === "match" ? (
            <ul className="space-y-2">
              {(q.left ?? []).map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3">
                  <label htmlFor={`m-${q.id}-${l.id}`} className="w-28 shrink-0 text-[1.0625rem] font-semibold tabular">
                    {qty(l.value, l.unit)}
                  </label>
                  <ArrowRight className="size-4 text-muted" aria-hidden />
                  <Select id={`m-${q.id}-${l.id}`} className="max-w-56" value={pairs[l.id] ?? ""} aria-label={t("learn.matchLabel", { left: qty(l.value, l.unit) })} onChange={(e) => setPairs((p) => ({ ...p, [l.id]: e.target.value }))}>
                    <option value="">{t("learn.matchPick")}</option>
                    {(q.right ?? []).map((r) => (
                      <option key={r.id} value={r.id}>
                        {qty(r.value, r.unit)}
                      </option>
                    ))}
                  </Select>
                </li>
              ))}
            </ul>
          ) : null}
        </fieldset>

        {!result ? (
          <>
            <ConfidenceScale value={confidence} onChange={setConfidence} label={t("learn.confidence")} />
            {err ? (
              <p role="alert" className="text-[0.9375rem] font-medium text-danger">
                {tk(err)}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" disabled={busy} data-testid="submit-answer">
                <Check aria-hidden />
                {busy ? t("learn.submitting") : t("learn.submit")}
              </Button>
              {assisted ? <Badge tone="warm">{t("learn.assisted")}</Badge> : null}
            </div>
            <HelpBar allowed={view.session.helpAllowed} onHelp={askHelp} />
            {help.map((h) => (
              <div key={h.kind} className="rounded-[var(--radius-md)] bg-warm-soft/70 px-4 py-3 text-[0.9375rem]">
                {h.kind === "hint" ? (
                  <p className="flex gap-2">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-warm" aria-hidden />
                    {tk(h.hintKey, h.hintParams)}
                  </p>
                ) : h.kind === "evidence" ? (
                  <div className="space-y-2">
                    <blockquote className="italic" lang={textLang(h.quote)}>
                      {quoted(locale, h.quote)}
                    </blockquote>
                    <SourceLinks areaId={view.area.id} source={h.source} quote={h.quote} />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="font-semibold">{t("learn.correctAnswer", { value: h.correctLabel ?? expectedText(h.expected) })}</p>
                    <Steps steps={h.steps} />
                  </div>
                )}
              </div>
            ))}
            <p className="text-[0.8125rem] text-subtle">{t("learn.selfOnly")}</p>
          </>
        ) : null}
      </form>

      {result ? (
        <div ref={feedbackRef} tabIndex={-1} className="mt-6 space-y-5 focus:outline-none" aria-live="polite" data-testid="feedback" data-correct={result.correct}>
          <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] px-5 py-4", result.correct ? "bg-hint-soft text-hint-ink" : "bg-warm-soft text-warm")}>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[1.0625rem] font-bold">
              {result.correct ? <CircleCheck className="size-5" aria-hidden /> : <CircleX className="size-5" aria-hidden />}
              <span>{result.correct ? t("learn.correct") : t("learn.wrong")}</span>
              <span className="font-semibold">
                {t("learn.yourAnswer")} <span className="ml-2 tabular">{answerText(q, result.answer)}</span>
              </span>
            </p>
            {result.confidence ? <span className="font-bold">{t("learn.sure", { n: result.confidence })}</span> : null}
          </div>
          <NeoFeedback correct={result.correct} sure={Boolean(result.confidence && result.confidence >= 4)} position={q.position} cards={view.session.cards} />
          {!result.correct && result.confidence && result.confidence >= 4 ? <p className="font-semibold text-warm">{t("learn.sureWrongNote")}</p> : null}
          {result.misconception ? <p className="prose-measure text-[1.0625rem] font-semibold">{tk(result.misconception)}</p> : null}
          {!result.correct ? <p className="font-semibold">{t("learn.correctAnswer", { value: result.solution.correctLabel ?? expectedText(result.expected) })}</p> : null}
          {view.facts && segments ? <ScaleBar n={segments} map={view.facts.map} /> : null}
          <Steps steps={result.solution.steps ?? []} title={t("learn.steps")} />
          {result.solution.quote ? (
            <blockquote className="border-l-4 border-hint/40 pl-3 text-[0.9375rem] italic text-ink-soft" lang={textLang(result.solution.quote)}>
              {quoted(locale, result.solution.quote)}
            </blockquote>
          ) : null}
          <SourceLinks areaId={view.area.id} source={result.solution.source ?? q.source} quote={result.solution.quote} />
          {result.assisted ? <Badge tone="warm">{t("learn.assisted")}</Badge> : null}
          {q.itemId ? <RemoveTask itemId={q.itemId} /> : null}
          <div className="border-t border-line pt-5">
            <Button size="lg" onClick={onNext} data-testid="next-question">
              {q.position >= total ? t("learn.finish") : t("learn.next")}
              <ArrowRight aria-hidden />
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

/** Sentence with a visible gap; screen readers hear "missing word" instead of underscores. */
function ClozeText({ text, quote }: { text: string; quote: string }) {
  const { t } = useI18n();
  const at = text.indexOf(BLANK);
  if (at < 0) return <span lang={textLang(quote)}>{text}</span>;
  return (
    <span lang={textLang(quote)}>
      {text.slice(0, at)}
      <span aria-hidden className="mx-1 inline-block w-24 border-b-4 border-brand" />
      <span className="sr-only">({t("learn.blank")})</span>
      {text.slice(at + BLANK.length)}
    </span>
  );
}

/** Rules and models cannot rule out unclear tasks: the learner can take one out of the pool. */
function RemoveTask({ itemId }: { itemId: string }) {
  const { t, tk } = useI18n();
  const toast = useToast();
  const [removed, setRemoved] = useState(false);
  const remove = async () => {
    try {
      await api(`/api/items/${itemId}`, { method: "PATCH", json: { status: "rejected" } });
      setRemoved(true);
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    }
  };
  if (removed) {
    return (
      <p role="status" className="text-[0.875rem] text-muted">
        {t("learn.taskRemoved")}
      </p>
    );
  }
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-[0.875rem] text-muted">
      {t("learn.removeTaskNote")}
      <Button variant="ghost" size="sm" onClick={remove} data-testid="remove-task">
        {t("learn.removeTask")}
      </Button>
    </p>
  );
}

function HelpBar({ allowed, onHelp }: { allowed: boolean; onHelp: (k: "hint" | "evidence" | "solution") => void }) {
  const { t } = useI18n();
  if (!allowed) {
    return (
      <p className="flex items-center gap-2 text-[0.9375rem] text-muted">
        <ShieldCheck className="size-4" aria-hidden />
        {t("learn.helpDisabled")}
      </p>
    );
  }
  return (
    <div className="space-y-2 rounded-[var(--radius-md)] border border-dashed border-line-strong px-4 py-3">
      <p className="text-[0.875rem] text-muted">{t("learn.helpNote")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" size="sm" onClick={() => onHelp("hint")}>
          <Lightbulb aria-hidden />
          {t("learn.hint")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onHelp("evidence")}>
          <FileSearch aria-hidden />
          {t("learn.showEvidence")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onHelp("solution")}>
          <Eye aria-hidden />
          {t("learn.showSolution")}
        </Button>
      </div>
    </div>
  );
}

function Summary({ view, qs, reload }: { view: SessionView; qs: PublicQ[]; reload: () => Promise<void> }) {
  const { t, tk, date } = useI18n();
  const { answerText } = useFmt();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const round = view.round;
  const cards = view.session.cards;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { game } = useGame();
  useEffect(() => {
    headingRef.current?.focus();
    notifyGame(); // points, level-ups and badges are picked up by the game layer
  }, []);

  const startNext = useCallback(
    async (opts: { variant?: string; format?: string; kind?: "now" | "review" }) => {
      setBusy(true);
      try {
        const v = await api<SessionView>(`/api/topics/${view.topic.id}/sessions`, {
          json: { kind: opts.kind ?? "now", variant: opts.variant, format: opts.format ?? view.session.format, previousId: view.session.id },
        });
        router.push(`/learn/${v.session.id}`);
      } catch (e) {
        toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
        setBusy(false);
      }
    },
    [router, toast, tk, view],
  );

  if (!round) {
    return (
      <Card className="p-6">
        <Notice tone="info" action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("common.retry")}</Button>}>
          {t("common.loading")}
        </Notice>
      </Card>
    );
  }
  const ce = round.confidentErrors[0] as unknown as
    | { position: number; question: PublicQ; answer: Record<string, unknown>; expected: Record<string, unknown>; confidence: number; solution: { steps?: Step[]; quote?: string; source?: Source }; misconception: string | null }
    | undefined;
  const ceQ = ce ? ({ ...(ce.question as object), id: "", position: ce.position, helpUsed: [], attempt: null } as unknown as PublicQ) : null;
  const reason =
    round.reason === "confident_error" && ce && ceQ
      ? t(cards ? "cards.reason.confident_error" : "reason.confident_error", { position: ce.position, chosen: answerText(ceQ, ce.answer), confidence: ce.confidence })
      : tk(`${cards ? "cards.reason" : "reason"}.${round.reason}`);
  const actionText = tk(`${cards ? "cards.action" : "action"}.${round.nextAction}`);
  const nextFormat = round.nextAction === "switch_format" ? round.suggestedFormat ?? FORMATS.find((f) => f !== view.session.format)! : view.session.format;
  const otherFormats = FORMATS.filter((f) => f !== nextFormat);
  const pct = Math.round((round.correct / Math.max(1, round.total)) * 100);

  return (
    <div className="space-y-5" data-testid="summary" data-action={round.nextAction}>
      <Card className="p-5 sm:p-8">
        <p className="eyebrow">
          {view.area.title} <span aria-hidden>/</span> {t("learn.summary")}
        </p>
        <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-[1.75rem] font-bold focus:outline-none sm:text-[2rem]">
          {t("learn.result", { a: round.correct, b: round.total })}
        </h1>
        <p className="mt-1 text-ink-soft">{view.topic.title}</p>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-ink/[0.07]" role="img" aria-label={`${pct} %`}>
          <div className="h-full rounded-full bg-hint" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-6 grid gap-4 rounded-[var(--radius-lg)] border border-line bg-surface-2 p-4 sm:grid-cols-[auto_1fr] sm:items-center sm:p-5" data-testid="unit-xp">
          <div className="flex items-center gap-3 sm:flex-col sm:gap-1">
            <Mascot mood={pct >= 80 ? "cheer" : pct >= 50 ? "happy" : "encourage"} size={72} interactive />
            <span className={cn("rounded-full bg-brand px-3 py-1 text-[0.875rem] font-bold text-white", view.session.prepared && "hidden")}>
              {t("game.earnedXp", { n: qs.filter((x) => x.attempt).length * XP.answer + (view.session.kind === "review" ? XP.review : XP.unit) })}
            </span>
          </div>
          <div className="min-w-0 space-y-3">
            <p className="font-bold leading-snug">{t(pct >= 80 ? "mascot.summaryGreat" : pct >= 50 ? "mascot.summaryOk" : "mascot.summaryLow")}</p>
            {game ? <LevelBar game={game} /> : null}
            <p className="text-[0.8125rem] text-muted">{t("game.fairPlay")}</p>
          </div>
        </div>
        <ul className="mt-5 divide-y divide-line">
          {qs.map((q) => (
            <li key={q.id} className="flex items-start justify-between gap-3 py-2.5 text-[0.9375rem]">
              <span className="flex min-w-0 items-start gap-2">
                {q.attempt?.correct ? <CircleCheck className="mt-0.5 size-4.5 shrink-0 text-hint" aria-label={t("learn.correct")} /> : <CircleX className="mt-0.5 size-4.5 shrink-0 text-warm" aria-label={t("learn.wrong")} />}
                <span className="min-w-0">
                  {q.attempt ? answerText(q, q.attempt.answer) : "–"}
                  {cards && q.attempt && !q.attempt.correct && q.attempt.solution.correctLabel ? (
                    <span className="block text-muted">{t("learn.correctAnswer", { value: q.attempt.solution.correctLabel })}</span>
                  ) : null}
                </span>
              </span>
              <span className="flex shrink-0 gap-1.5">
                {q.attempt?.assisted ? <Badge tone="warm">{t("learn.assisted")}</Badge> : null}
                {q.attempt?.confidence ? <Badge>{t("learn.sure", { n: q.attempt.confidence })}</Badge> : null}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {ce && ceQ ? (
        <Card className="p-5 sm:p-8" data-testid="contrast">
          <h2 className="text-[1.25rem] font-bold">{t(cards ? "cards.compareTitle" : "learn.compareTitle")}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-[var(--radius-md)] bg-warm-soft p-4 text-warm">
              <p className="text-[0.8125rem] font-semibold uppercase tracking-wide">{t("learn.yourWay")}</p>
              <p className="mt-2 text-[1.25rem] font-bold tabular">{answerText(ceQ, ce.answer)}</p>
              <p className="mt-1 font-semibold">{t("learn.sure", { n: ce.confidence })}</p>
              {ce.misconception ? <p className="mt-2 text-[0.9375rem] text-ink">{tk(ce.misconception)}</p> : null}
            </div>
            <div className="rounded-[var(--radius-md)] bg-hint-soft p-4 text-hint-ink">
              <p className="text-[0.8125rem] font-semibold uppercase tracking-wide">{t("learn.rightWay")}</p>
              <p className="mt-2 text-[1.25rem] font-bold tabular">{answerText(ceQ, ce.expected)}</p>
              <div className="mt-2 text-ink">
                <Steps steps={ce.solution.steps ?? []} />
              </div>
            </div>
          </div>
          {view.facts ? (
            <div className="mt-4">
              <ScaleBar n={mapLength(ceQ) ?? 4} map={view.facts.map} />
            </div>
          ) : null}
          <div className="mt-4">
            <SourceLinks areaId={view.area.id} source={ce.solution.source} quote={ce.solution.quote} />
          </div>
        </Card>
      ) : null}

      <Card className="p-5 sm:p-8">
        <p className="eyebrow">{t("learn.nextStep")}</p>
        <h2 className="mt-2 text-[1.375rem] font-bold">{actionText}</h2>
        <div className="mt-3 rounded-[var(--radius-md)] bg-surface-2 px-4 py-3 ring-1 ring-line">
          <p className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{t("learn.why")}</p>
          <p className="prose-measure mt-1 text-ink" data-testid="reason">
            {reason}
          </p>
          <p className="mt-2 text-[0.8125rem] text-subtle">{t("home.basis", { a: round.correct, b: round.total })}</p>
          {cards ? null : <p className="mt-1 text-[0.8125rem] text-subtle">{t("reason.rule", { version: round.ruleVersion })}</p>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={() => startNext({ variant: round.nextVariant, format: nextFormat })} disabled={busy} data-testid="next-action">
            {round.nextAction === "switch_format" ? <FormatIcon format={nextFormat} /> : <Repeat2 aria-hidden />}
            {actionText}
            {round.nextAction === "switch_format" ? ` · ${tk(`format.${nextFormat}`)}` : ""}
          </Button>
        </div>
        <div className={cn("mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.9375rem]", cards && "hidden")}>
          <span className="text-muted">{t("format.switch")}:</span>
          {otherFormats.map((f) => (
            <button key={f} type="button" disabled={busy} onClick={() => startNext({ variant: round.nextVariant, format: f })} className="font-semibold text-brand hover:underline">
              {tk(`format.${f}`)}
            </button>
          ))}
        </div>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-[12px] bg-brand-soft text-brand">
            <CalendarDays className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-[0.875rem] text-muted">{t("learn.nextReview")}</p>
            <p className="font-semibold" data-testid="next-review">
              {t("learn.nextReviewAt", { when: date(round.effectiveDueAt ?? round.dueAt, { dateStyle: "full", timeStyle: "short" }), stage: round.stage })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {round.reviewId ? (
            <Button variant="secondary" onClick={() => setMoving(true)} data-testid="move-review">
              <CalendarDays aria-hidden />
              {t("reviews.move")}
            </Button>
          ) : null}
          <Link href="/" className="inline-flex h-11 items-center gap-1.5 rounded-[var(--radius-md)] px-4 font-semibold text-brand hover:bg-brand-soft">
            <ListChecks className="size-4.5" aria-hidden />
            {t("nav.today")}
          </Link>
        </div>
      </Card>
      <MoveReviewDialog review={moving && round.reviewId ? { id: round.reviewId, effectiveDueAt: round.effectiveDueAt ?? round.dueAt } : null} onClose={() => setMoving(false)} onSaved={() => void reload()} />
    </div>
  );
}
