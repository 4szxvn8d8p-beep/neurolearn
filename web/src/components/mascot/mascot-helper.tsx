"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, Lightbulb, RotateCcw, SendHorizontal, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useStatus } from "@/components/layout/status";
import { cn } from "@/lib/utils";
import { pageOf, type NeoPage } from "@/domain/neo/intent";
import { Mascot } from "./mascot";

/** kept for existing imports */
export const tipPage = pageOf;

type Evidence = { chunkId: number; quote: string; documentId: string; documentName: string; pageNo: number };
type Reply = {
  kind: "smalltalk" | "app" | "status" | "tip" | "course" | "missing" | "offline";
  text?: string;
  thinking?: string;
  intent?: string;
  evidence: Evidence[];
  source: "model" | "rules" | "search" | "data";
  link?: { href: string; label: string };
};
type Msg = { id: number; role: "user" | "neo"; text: string; reply?: Reply };

function actionFor(page: NeoPage, path: string): { href: string; key: string } | null {
  switch (page) {
    case "area":
      return { href: `${path}?coach=1`, key: "mascot.action.coach" };
    case "home":
    case "welcome":
      return { href: "/areas", key: "mascot.action.areas" };
    case "profile":
      return { href: "/profile#badges", key: "mascot.action.badges" };
    default:
      return null;
  }
}

let nextId = 1;

/**
 * Neo, bottom right: a chat window. The first message is a tip for the current
 * page (plain text, no model). Learner messages go to /api/neo/chat, where the
 * server decides what Neo may say; without a model Neo still answers small talk.
 * It never opens by itself.
 */
export function MascotHelper({ path }: { path: string }) {
  const { t, tk, list, locale } = useI18n();
  const { health } = useStatus();
  const [open, setOpen] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const page = pageOf(path);
  const dialogId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const offline = health && health.model.state !== "online";
  const tips = [...list(`mascot.tips.${page}`), ...(offline && (page === "area" || page === "home") ? [t("mascot.offline")] : [])];
  const tip = tips.length ? tips[tipIndex % tips.length] : t("mascot.hello");
  const action = actionFor(page, path);

  // a new page starts with its first tip and a closed window; the conversation stays
  const [lastPage, setLastPage] = useState(page);
  if (lastPage !== page) {
    setLastPage(page);
    setTipIndex(0);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const mine: Msg = { id: nextId++, role: "user", text: content.slice(0, 1000) };
    const history = [...messages, mine];
    setMessages(history);
    setDraft("");
    setBusy(true);
    try {
      const res = await fetch("/api/neo/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          path,
          locale,
          tz: -new Date().getTimezoneOffset(),
          messages: history.slice(-12).map((m) => ({ role: m.role, content: (m.role === "neo" ? m.text || "…" : m.text).slice(0, 1000) })),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const reply = (await res.json()) as Reply;
      setMessages((m) => [...m, { id: nextId++, role: "neo", text: replyText(reply), reply }]);
    } catch {
      setMessages((m) => [...m, { id: nextId++, role: "neo", text: t("mascot.chat.error") }]);
    } finally {
      setBusy(false);
    }
  }

  function replyText(r: Reply): string {
    if (r.text) return r.text;
    if (r.kind === "smalltalk" && r.intent) return tk(`mascot.chat.intent.${r.intent}`);
    if (r.kind === "course") return t("mascot.chat.found");
    if (r.kind === "missing") return t("mascot.chat.missing");
    return t("mascot.chat.noModel");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(draft);
  }

  const mood = busy ? "think" : open ? "wave" : "happy";

  return (
    <div className="pointer-events-none fixed bottom-20 right-3 z-30 flex flex-col items-end gap-2 sm:right-5 md:bottom-5" data-testid="mascot-helper">
      {open ? (
        <div
          id={dialogId}
          role="dialog"
          aria-label={t("mascot.chat.title")}
          className="pointer-events-auto flex max-h-[min(72vh,600px)] w-[min(92vw,390px)] animate-bubble-in flex-col overflow-hidden rounded-[var(--radius-lg)] border-2 border-line bg-surface shadow-[var(--shadow-pop)]"
          data-testid="neo-chat"
        >
          <header className="flex items-center gap-3 border-b-2 border-line bg-brand-soft px-4 py-3">
            <Mascot mood={mood} size={40} animated={busy} />
            <div className="min-w-0 flex-1">
              <p className="font-black leading-tight">{t("mascot.name")}</p>
              <p className="truncate text-[0.8125rem] font-semibold text-muted">{busy ? t("mascot.chat.thinking") : t("mascot.chat.title")}</p>
            </div>
            {messages.length ? (
              <button type="button" onClick={() => setMessages([])} aria-label={t("mascot.chat.clear")} title={t("mascot.chat.clear")} className="grid size-9 place-items-center rounded-full text-muted hover:bg-ink/5">
                <RotateCcw className="size-4" aria-hidden />
              </button>
            ) : null}
            <button type="button" onClick={() => setOpen(false)} aria-label={t("mascot.close")} className="grid size-9 place-items-center rounded-full text-muted hover:bg-ink/5">
              <X className="size-4" aria-hidden />
            </button>
          </header>

          <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {/* page tip: Neo's first message, no model involved */}
            <div className="max-w-[88%] rounded-2xl rounded-bl-sm bg-sun-soft px-3.5 py-2.5" data-testid="neo-tip">
              <p className="flex items-center gap-1.5 text-[0.75rem] font-bold uppercase tracking-wide text-ink/60">
                <Lightbulb className="size-3.5" aria-hidden />
                {t("mascot.chat.tipLabel")}
              </p>
              <p className="mt-1 leading-snug">{tip}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                {tips.length > 1 ? (
                  <button type="button" className="text-[0.875rem] font-bold text-brand hover:underline" onClick={() => setTipIndex((i) => i + 1)}>
                    {t("mascot.more")}
                  </button>
                ) : null}
                {action ? (
                  <Link href={action.href} onClick={() => setOpen(false)} className="inline-flex items-center gap-1 text-[0.875rem] font-bold text-hint hover:underline">
                    {t(action.key as never)}
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                ) : null}
              </div>
            </div>
            {page === "learn" ? <p className="max-w-[88%] rounded-2xl rounded-bl-sm bg-canvas px-3.5 py-2.5 text-[0.9375rem]">{t("mascot.chat.learnNote")}</p> : null}

            {messages.map((m) => (m.role === "user" ? <UserBubble key={m.id} text={m.text} /> : <NeoBubble key={m.id} msg={m} />))}

            {busy ? (
              <div className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-sm bg-canvas px-4 py-3" role="status" aria-label={t("mascot.chat.thinking")}>
                {[0, 1, 2].map((k) => (
                  <span key={k} className="size-2 animate-bounce rounded-full bg-brand/60 motion-reduce:animate-none" style={{ animationDelay: `${k * 150}ms` }} />
                ))}
              </div>
            ) : null}
          </div>

          {!messages.length ? (
            <div className="flex flex-wrap gap-2 px-4 pb-2">
              {list("mascot.chat.suggestions").map((s) => (
                <button key={s} type="button" onClick={() => void send(s)} className="rounded-full border-2 border-line px-3 py-1 text-[0.875rem] font-semibold hover:border-brand/40 hover:bg-brand-soft">
                  {s}
                </button>
              ))}
            </div>
          ) : null}

          <form onSubmit={onSubmit} className="flex items-end gap-2 border-t-2 border-line p-3">
            <label htmlFor={`${dialogId}-input`} className="sr-only">
              {t("mascot.chat.placeholder")}
            </label>
            <textarea
              id={`${dialogId}-input`}
              ref={inputRef}
              rows={1}
              value={draft}
              maxLength={1000}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(draft);
                }
              }}
              placeholder={t("mascot.chat.placeholder")}
              className="max-h-28 min-h-11 flex-1 resize-none rounded-[14px] border-2 border-line bg-canvas px-3 py-2.5 leading-snug outline-none focus:border-brand"
              data-testid="neo-input"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              aria-label={t("mascot.chat.send")}
              className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-brand text-white shadow-[0_3px_0_#16357a] disabled:opacity-40 active:translate-y-[2px] active:shadow-none"
              data-testid="neo-send"
            >
              <SendHorizontal className="size-5" aria-hidden />
            </button>
          </form>
        </div>
      ) : null}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-label={open ? t("mascot.close") : t("mascot.chat.open")}
        className={cn(
          "pointer-events-auto grid size-14 place-items-center rounded-full border-2 border-line bg-surface shadow-[var(--shadow-pop)] transition-colors hover:border-brand/40",
          open && "ring-4 ring-brand/25",
        )}
        data-testid="mascot-button"
        data-tour="neo"
      >
        <Mascot mood={mood} size={44} animated={open} />
      </button>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-brand px-3.5 py-2.5 text-white">{text}</p>;
}

function NeoBubble({ msg }: { msg: Msg }) {
  const { t, tk } = useI18n();
  const r = msg.reply;
  const label = r ? tk(`mascot.chat.kind.${r.kind}`) : "";
  return (
    <div className="max-w-[90%] space-y-2" data-testid="neo-reply" data-kind={r?.kind ?? "error"}>
      <div className="rounded-2xl rounded-bl-sm bg-canvas px-3.5 py-2.5">
        {label ? <p className="mb-1 text-[0.75rem] font-bold uppercase tracking-wide text-ink/55">{label}</p> : null}
        <p className="whitespace-pre-wrap leading-snug">{msg.text}</p>
        {r?.link ? (
          <Link href={r.link.href} className="mt-1.5 inline-flex items-center gap-1 text-[0.875rem] font-bold text-brand hover:underline" data-testid="neo-link">
            {r.link.label}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : null}
        {r?.kind === "offline" ? (
          <Link href="/settings" className="mt-1.5 inline-flex items-center gap-1 text-[0.875rem] font-bold text-brand hover:underline">
            {t("mascot.chat.noModelLink")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      {r?.evidence.length ? (
        <ul className="space-y-1.5">
          {r.evidence.map((e) => (
            <li key={e.chunkId} className="rounded-xl border-2 border-line bg-surface px-3 py-2 text-[0.875rem]">
              <p className="italic">„{e.quote}“</p>
              <p className="mt-1 flex items-center gap-1 text-[0.8125rem] font-semibold text-muted">
                <BookOpen className="size-3.5" aria-hidden />
                {e.documentName}, {t("mascot.chat.page", { n: e.pageNo })}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {r?.thinking ? (
        <details className="text-[0.8125rem] text-muted">
          <summary className="cursor-pointer font-semibold">{t("mascot.chat.howThought")}</summary>
          <p className="mt-1 whitespace-pre-wrap border-l-2 border-line pl-2">{r.thinking}</p>
        </details>
      ) : null}
    </div>
  );
}
