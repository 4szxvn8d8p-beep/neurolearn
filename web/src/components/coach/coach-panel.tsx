"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { withBase } from "@/lib/base-path";
import { ArrowUp, BookOpenCheck, Calculator, CircleHelp, ExternalLink, FileSearch, Quote, ShieldAlert, Trash2, WifiOff } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { textLang } from "@/lib/text-lang";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Spinner } from "@/components/ui/state";
import { Segmented } from "@/components/ui/segmented";
import type { CoachAnswer } from "@/types/api";

type Mode = "ask" | "explain" | "summarize" | "goals";
type Msg = { id: number; role: "user"; text: string; mode: Mode } | { id: number; role: "coach"; answer: CoachAnswer; question: string } | { id: number; role: "error"; key: string };

let lastArea: string | null = null;

/**
 * The central coach. It only answers from the active area's selected pages.
 * The chat lives in memory only and is cleared when the area changes.
 */
export function CoachPanel({
  areaId,
  areaTitle,
  topicId,
  questionId,
  onAssisted,
  onClose,
  className,
}: {
  areaId: string;
  areaTitle: string;
  topicId?: string;
  questionId?: string | null;
  onAssisted?: () => void;
  onClose?: () => void;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("ask");
  const [busy, setBusy] = useState(false);
  const [wasReset] = useState(() => lastArea !== null && lastArea !== areaId);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    lastArea = areaId;
  }, [areaId]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const ask = async (question: string, opts: { chunkId?: number; mode?: Mode } = {}) => {
    const q = question.trim();
    if (!q || busy) return;
    const m = opts.mode ?? mode;
    setMessages((xs) => [...xs, { id: Date.now(), role: "user", text: q, mode: m }]);
    setInput("");
    setBusy(true);
    try {
      const answer = await api<CoachAnswer>(`/api/areas/${areaId}/coach`, {
        json: { question: q, mode: m, topicId, questionId: questionId ?? undefined, chunkId: opts.chunkId, locale },
      });
      if (answer.assistedMarked) onAssisted?.();
      setMessages((xs) => [...xs, { id: Date.now() + 1, role: "coach", answer, question: q }]);
    } catch (e) {
      setMessages((xs) => [...xs, { id: Date.now() + 1, role: "error", key: e instanceof ApiError ? e.messageKey : "error.generic" }]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  return (
    <section aria-labelledby="coach-title" className={cn("flex min-h-[420px] flex-col rounded-[var(--radius-lg)] border border-line/70 bg-surface shadow-[var(--shadow-card)]", className)}>
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 id="coach-title" className="text-[1.25rem] font-bold">
            {t("coach.title")}
          </h2>
          <p className="truncate text-[0.875rem] text-muted">{t("coach.context", { area: areaTitle })}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {messages.length ? (
            <Button variant="ghost" size="sm" onClick={() => setMessages([])} aria-label={t("coach.clear")}>
              <Trash2 aria-hidden />
            </Button>
          ) : null}
          {onClose ? (
            <Button variant="secondary" size="sm" onClick={onClose} className="min-[960px]:hidden">
              {t("common.back")}
            </Button>
          ) : null}
        </div>
      </header>

      <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-4" aria-live="polite" aria-busy={busy}>
        {wasReset && messages.length === 0 ? <Notice tone="info">{t("coach.reset")}</Notice> : null}
        {messages.length === 0 ? (
          <div className="rounded-[var(--radius-md)] bg-surface-2 px-4 py-4 text-[0.9375rem] text-muted">
            <p>{t("coach.empty")}</p>
            <p className="mt-2 text-[0.8125rem] text-subtle">{t("coach.privacy")}</p>
          </div>
        ) : null}
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <p className="max-w-[85%] rounded-[16px] rounded-br-[6px] bg-brand px-4 py-2.5 text-[0.9375rem] text-white">
                <span className="sr-only">{t("coach.you")}: </span>
                {m.text}
              </p>
            </div>
          ) : m.role === "error" ? (
            <Notice key={m.id} tone="error">
              {t(m.key as never)}
            </Notice>
          ) : (
            <CoachReply key={m.id} areaId={areaId} answer={m.answer} onClarify={(chunkId) => ask(m.question, { chunkId, mode: "ask" })} />
          ),
        )}
        {busy ? <Spinner label={t("coach.thinking")} className="text-[0.9375rem]" /> : null}
      </div>

      <form
        className="space-y-2.5 border-t border-line px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(input);
        }}
      >
        <Segmented<Mode>
          size="sm"
          label={t("coach.title")}
          value={mode}
          onChange={setMode}
          options={(["ask", "explain", "summarize", "goals"] as Mode[]).map((v) => ({ value: v, label: t(`coach.modes.${v}`) }))}
        />
        {questionId ? <p className="text-[0.8125rem] text-warm">{t("coach.assistWarning")}</p> : null}
        <div className="flex items-end gap-2">
          <label htmlFor="coach-input" className="sr-only">
            {t("coach.placeholder")}
          </label>
          <textarea
            ref={inputRef}
            id="coach-input"
            rows={2}
            value={input}
            maxLength={1000}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask(input);
              }
            }}
            placeholder={t("coach.placeholder")}
            className="min-h-11 flex-1 resize-none rounded-[var(--radius-md)] border border-line-strong bg-surface px-3.5 py-2.5 text-base placeholder:text-subtle focus-visible:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/15"
          />
          <Button type="submit" disabled={busy || !input.trim()} aria-label={t("coach.send")} className="size-11 px-0!">
            <ArrowUp aria-hidden />
          </Button>
        </div>
      </form>
    </section>
  );
}

function fmtQty(num: (n: number) => string, v: { value: number; unit: string }) {
  return `${num(v.value)} ${v.unit}`;
}

export function EvidenceCard({ areaId, e }: { areaId: string; e: CoachAnswer["evidence"][number] }) {
  const { t } = useI18n();
  return (
    <figure className="rounded-[var(--radius-md)] border border-line bg-surface-2 p-3.5">
      <blockquote className="flex gap-2 text-[0.9375rem] text-ink" lang={textLang(e.quote)}>
        <Quote className="mt-0.5 size-4 shrink-0 text-hint" aria-hidden />
        <span>{e.quote}</span>
      </blockquote>
      <figcaption className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.875rem]">
        <span className="font-semibold text-ink-soft">
          {e.documentName} · {t("common.pdfPage", { page: e.pageNo })}
        </span>
        <Link
          href={`/areas/${areaId}/documents/${e.documentId}?page=${e.pageNo}&chunk=${e.chunkId}&q=${encodeURIComponent(e.quote)}`}
          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
          data-testid="open-source"
        >
          <FileSearch className="size-4" aria-hidden />
          {t("common.openSource")}
        </Link>
        <a href={withBase(`/api/documents/${e.documentId}/file#page=${e.pageNo}`)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
          <ExternalLink className="size-4" aria-hidden />
          {t("common.openOriginal")}
        </a>
      </figcaption>
    </figure>
  );
}

function CoachReply({ areaId, answer, onClarify }: { areaId: string; answer: CoachAnswer; onClarify: (chunkId: number) => void }) {
  const { t, num } = useI18n();
  const notice =
    answer.notice && answer.notice !== "invented_source" ? (
      <p className="flex items-center gap-1.5 text-[0.8125rem] text-warn">
        <WifiOff className="size-3.5" aria-hidden />
        {t(answer.notice === "model_missing" ? "model.missing_model" : answer.notice === "config_error" ? "model.config_error" : "model.offline")} · {t("model.offlineHint")}
      </p>
    ) : null;

  return (
    <div className="space-y-2.5" data-testid="coach-reply" data-status={answer.status}>
      <span className="sr-only">{t("coach.coach")}:</span>
      {answer.status === "supported" && answer.calculation ? (
        <>
          <div className="rounded-[var(--radius-md)] bg-hint-soft px-4 py-3.5 text-hint-ink">
            <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold uppercase tracking-wide">
              <Calculator className="size-4" aria-hidden />
              {t("coach.templateTitle")}
            </p>
            <p className="mt-2 text-[0.9375rem]">{t("coach.calcStep", { d: num(answer.calculation.denominator), unit: answer.calculation.mapUnit, per: `${num(answer.calculation.per)} ${answer.calculation.ground}` })}</p>
            <p className="mt-1 text-[1.25rem] font-bold" data-testid="coach-result">
              {answer.calculation.direction === "map_to_nature"
                ? t("coach.calcToNature", { map: fmtQty(num, answer.calculation.input), real: fmtQty(num, answer.calculation.result) })
                : t("coach.calcToMap", { real: fmtQty(num, answer.calculation.input), map: fmtQty(num, answer.calculation.result) })}
            </p>
          </div>
          {answer.evidence.map((e) => (
            <EvidenceCard key={e.chunkId} areaId={areaId} e={e} />
          ))}
        </>
      ) : null}
      {answer.status === "supported" && !answer.calculation ? (
        <>
          <div className="rounded-[16px] rounded-bl-[6px] bg-surface-2 px-4 py-3">
            <p className="text-[0.75rem] font-semibold uppercase tracking-wide text-muted">{t("coach.modelAnswer")}</p>
            <p className="mt-1 whitespace-pre-line text-[0.9375rem]">{answer.answer}</p>
          </div>
          {answer.evidence.map((e) => (
            <EvidenceCard key={e.chunkId} areaId={areaId} e={e} />
          ))}
        </>
      ) : null}
      {answer.status === "clarify" ? (
        <div className="space-y-2 rounded-[var(--radius-md)] border border-brand/20 bg-brand-soft/50 px-4 py-3">
          <p className="flex items-center gap-1.5 font-semibold text-brand-ink">
            <CircleHelp className="size-4.5" aria-hidden />
            {answer.clarifyQuestion ?? t("coach.clarify")}
          </p>
          {answer.clarify ? (
            <div className="flex flex-col gap-1.5">
              {answer.clarify.map((o) => (
                <Button key={o.chunkId} variant="secondary" size="sm" className="h-auto justify-start py-2 text-left whitespace-normal" onClick={() => onClarify(o.chunkId)}>
                  {t("coach.clarifyOption", { label: o.label, scale: num(o.denominator), doc: o.documentName, page: o.pageNo })}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {answer.status === "missing" ? (
        <Notice tone="warn" role="status">
          {t("coach.missing")}
        </Notice>
      ) : null}
      {answer.status === "blocked" ? (
        <div role="alert" className="flex gap-2 rounded-[var(--radius-md)] border border-danger/20 bg-danger-soft px-4 py-3 text-[0.9375rem] text-danger">
          <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          {t("coach.blocked")}
        </div>
      ) : null}
      {answer.status === "excerpts" ? (
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 font-semibold">
            <BookOpenCheck className="size-4.5 text-hint" aria-hidden />
            {t("coach.excerptsTitle")}
          </p>
          <p className="text-[0.8125rem] text-muted">{t("coach.excerptsNote")}</p>
          {answer.evidence.map((e) => (
            <EvidenceCard key={e.chunkId} areaId={areaId} e={e} />
          ))}
        </div>
      ) : null}
      {answer.assistedMarked ? <p className="text-[0.8125rem] font-medium text-warm">{t("coach.assistedNote")}</p> : null}
      {notice}
    </div>
  );
}
