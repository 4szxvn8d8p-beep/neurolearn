"use client";

import Link from "next/link";
import { quoted } from "@/i18n";
import { useState } from "react";
import { Calculator, Check, FileSearch, Layers, Pencil, Play, Plus, Repeat2, Bot, TextCursorInput, TextSearch, Trash2, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { textLang } from "@/lib/text-lang";
import { useStartSession } from "@/hooks/use-start-session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { EmptyState, Spinner } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useStatus } from "@/components/layout/status";
import type { DocumentListItem, ItemRow, ProposeResult, TopicItem } from "@/types/api";

export function TopicsTab({ areaId, topics, documents, onChange }: { areaId: string; topics: TopicItem[]; documents: DocumentListItem[]; onChange: () => void }) {
  const { t, tk, locale } = useI18n();
  const toast = useToast();
  const [proposing, setProposing] = useState(false);
  const [result, setResult] = useState<Pick<ProposeResult, "created" | "warnings" | "modelNotice"> | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [editing, setEditing] = useState<TopicItem | null>(null);
  const ready = documents.filter((d) => d.state === "ready");

  const propose = async () => {
    setProposing(true);
    try {
      const r = await api<ProposeResult>(`/api/areas/${areaId}/topics`, { json: { locale } });
      setResult({ created: r.created, warnings: r.warnings, modelNotice: r.modelNotice });
      onChange();
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    } finally {
      setProposing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button onClick={propose} disabled={proposing || ready.length === 0} data-testid="propose-topics">
          <TextSearch aria-hidden />
          {t("topics.propose")}
        </Button>
        <Button variant="secondary" onClick={() => setManualOpen(true)} disabled={ready.length === 0}>
          <Plus aria-hidden />
          {t("topics.manual")}
        </Button>
      </div>
      {proposing ? <Spinner label={t("topics.proposing")} /> : null}
      {result ? (
        <div className="space-y-2">
          <Notice tone={result.created ? "success" : "info"}>{result.created ? t("topics.proposed", { n: result.created }) : t("topics.noneNew")}</Notice>
          {result.warnings.map((w) => (
            <Notice key={w} tone="warn">
              {tk(`topics.warnings.${w}`)}
            </Notice>
          ))}
          {result.modelNotice ? <p className="text-[0.875rem] text-muted">{t("topics.modelNotice")}</p> : null}
        </div>
      ) : null}

      {topics.length === 0 ? (
        <EmptyState icon={<Layers />} title={t("topics.empty")}>
          {ready.length ? t("topics.emptyText") : t("docs.emptyText")}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {topics.map((tp) => (
            <TopicCard key={tp.id} areaId={areaId} topic={tp} onChange={onChange} onEdit={() => setEditing(tp)} />
          ))}
        </ul>
      )}

      <TopicDialog areaId={areaId} documents={ready} open={manualOpen} onClose={() => setManualOpen(false)} onSaved={onChange} />
      <TopicDialog areaId={areaId} documents={ready} topic={editing} open={!!editing} onClose={() => setEditing(null)} onSaved={onChange} />
    </div>
  );
}

function TopicCard({ areaId, topic, onChange, onEdit }: { areaId: string; topic: TopicItem; onChange: () => void; onEdit: () => void }) {
  const { t, tk, locale } = useI18n();
  const toast = useToast();
  const { health } = useStatus();
  const { start, busy } = useStartSession();
  const [items, setItems] = useState<ItemRow[] | null>(null);
  const [drafting, setDrafting] = useState(false);
  /** number of fill-in tasks just created (null = not asked) */
  const [clozeResult, setClozeResult] = useState<number | null>(null);
  const confirmed = topic.status === "confirmed";
  const canLearn = topic.hasTemplate || topic.itemsApproved > 0;

  const patch = async (body: object, msg?: string) => {
    try {
      await api(`/api/topics/${topic.id}`, { method: "PATCH", json: body });
      if (msg) toast(msg);
      onChange();
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    }
  };

  const loadItems = async () => setItems((await api<{ items: ItemRow[] }>(`/api/topics/${topic.id}/items`)).items);

  const draft = async (method: "model" | "cloze") => {
    setDrafting(true);
    setClozeResult(null);
    try {
      const r = await api<{ created: number; items: ItemRow[] }>(`/api/topics/${topic.id}/items`, { json: { locale, method } });
      if (method === "cloze") setClozeResult(r.created);
      // fill-in answers stay hidden at first: seeing them would spoil the practice
      if (method === "model" || items) setItems(r.items);
      onChange();
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    } finally {
      setDrafting(false);
    }
  };

  const approveAll = async () => {
    try {
      const r = await api<{ items: ItemRow[] }>(`/api/topics/${topic.id}/items`, { method: "PATCH", json: { status: "approved" } });
      setClozeResult(null);
      if (items) setItems(r.items);
      onChange();
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    }
  };

  const setItem = async (id: string, status: "approved" | "rejected") => {
    try {
      await api(`/api/items/${id}`, { method: "PATCH", json: { status } });
      await loadItems();
      onChange();
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    }
  };

  return (
    <li>
      <Card className="p-4 sm:p-5" data-testid="topic-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={confirmed ? "hint" : "neutral"}>{confirmed ? t("topics.confirmed") : t("topics.draft")}</Badge>
              <Badge tone={topic.origin === "model" ? "brand" : "neutral"} icon={topic.origin === "model" ? <Bot /> : undefined}>
                {t(`topics.origin.${topic.origin}`)}
              </Badge>
              {topic.hasTemplate ? (
                <Badge tone="hint" icon={<Calculator />}>
                  {t("topics.template")}
                </Badge>
              ) : null}
            </div>
            <h2 className="mt-2 text-[1.125rem] font-semibold">{topic.title}</h2>
            <p className="mt-1 text-[0.9375rem] text-ink-soft">
              <span className="font-semibold">{t("topics.goal")}: </span>
              {topic.goal}
            </p>
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`${t("common.edit")}: ${topic.title}`}>
              <Pencil aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`${t("topics.deleteTopic")}: ${topic.title}`}
              onClick={async () => {
                if (!window.confirm(`${t("topics.deleteTopic")}?`)) return;
                try {
                  await api(`/api/topics/${topic.id}`, { method: "DELETE" });
                  onChange();
                } catch (e) {
                  toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
                }
              }}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        </div>

        {(topic.warnings ?? []).map((w) => (
          <Notice key={w} tone="warn" className="mt-3">
            {tk(`topics.warnings.${w}`)}
          </Notice>
        ))}

        <div className="mt-3">
          <p className="text-[0.8125rem] font-semibold uppercase tracking-wide text-muted">{t("topics.sources")}</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {topic.sources.map((s) => (
              <li key={s.chunkId}>
                <Link href={`/areas/${areaId}/documents/${s.documentId}?page=${s.pageNo}&chunk=${s.chunkId}`} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[0.875rem] font-medium text-brand ring-1 ring-line hover:bg-brand-soft">
                  <FileSearch className="size-3.5" aria-hidden />
                  {s.documentName} · {t("common.pdfPage", { page: s.pageNo })}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {!confirmed ? (
            <Button onClick={() => patch({ status: "confirmed" }, t("topics.confirmedToast"))} data-testid="confirm-topic">
              <Check aria-hidden />
              {t("topics.confirm")}
            </Button>
          ) : canLearn ? (
            <>
              <Button onClick={() => start(topic.id, { kind: "now" })} disabled={busy} data-testid="start-topic">
                <Play aria-hidden />
                {t("topics.start")}
              </Button>
            </>
          ) : (
            <p className="text-[0.9375rem] text-muted">{t("topics.noTemplate")}</p>
          )}
          {topic.hasTemplate ? null : (
            <>
              <Button variant={canLearn ? "secondary" : "primary"} onClick={() => void draft("cloze")} disabled={drafting} data-testid="create-cloze">
                <TextCursorInput aria-hidden />
                {t("topics.clozeDraft")}
              </Button>
              {health?.model.state === "online" ? (
                <Button variant="secondary" onClick={() => void draft("model")} disabled={drafting}>
                  <Bot aria-hidden />
                  {t("topics.draftItems")}
                </Button>
              ) : null}
              {topic.itemDrafts > 0 || topic.itemsApproved > 0 ? (
                <Button variant="ghost" onClick={() => (items ? setItems(null) : void loadItems())}>
                  {t("topics.drafts")} ({topic.itemDrafts})
                </Button>
              ) : null}
            </>
          )}
          {confirmed && topic.itemsApproved ? <span className="text-[0.875rem] text-muted">{t("topics.itemsCount", { n: topic.itemsApproved })}</span> : null}
          {confirmed && canLearn ? (
            <Button variant="ghost" onClick={() => start(topic.id, { kind: "review" })} disabled={busy}>
              <Repeat2 aria-hidden />
              {t("topics.reviewEarly")}
            </Button>
          ) : null}
        </div>
        {!topic.hasTemplate && !topic.itemsApproved && !topic.itemDrafts ? <p className="mt-2 text-[0.875rem] text-muted">{t("topics.clozeNote")}</p> : null}
        {drafting ? <Spinner className="mt-3" label={t("common.loading")} /> : null}
        {clozeResult === 0 ? (
          <Notice tone="info" className="mt-3">
            {t("topics.clozeNone")}
          </Notice>
        ) : null}
        {topic.itemDrafts > 0 && !topic.hasTemplate ? (
          <Notice
            tone="info"
            className="mt-3"
            title={clozeResult ? t("topics.clozeCreated", { n: clozeResult }) : `${t("topics.drafts")}: ${topic.itemDrafts}`}
            action={
              <Button size="sm" onClick={approveAll} data-testid="approve-all">
                <Check aria-hidden />
                {t("topics.useAll")}
              </Button>
            }
          >
            {t(clozeResult ? "topics.clozeCheck" : "topics.draftItemsHint")}
          </Notice>
        ) : null}
        {items ? (
          <div className="mt-4 space-y-3">
            <p className="text-[0.875rem] text-muted">{t("topics.draftItemsHint")}</p>
            {items.map((it) => (
              <div key={it.id} className="rounded-[var(--radius-md)] border border-line p-3.5">
                <Badge>{t(`topics.itemOrigin.${it.origin}`)}</Badge>
                <p className="mt-1.5 font-semibold" lang={it.origin === "cloze" ? textLang(it.quote) : undefined}>
                  {it.prompt}
                </p>
                <ul className="mt-1.5 list-inside list-disc text-[0.9375rem] text-ink-soft">
                  {it.options.map((o, i) => (
                    <li key={i} className={i === it.answerIndex ? "font-semibold text-hint-ink" : undefined}>
                      {o}
                      {i === it.answerIndex ? ` (${t("topics.correctOption")})` : ""}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[0.875rem] italic text-muted">{quoted(locale, it.quote)}</p>
                <div className="mt-3 flex gap-2">
                  {it.status === "draft" ? (
                    <>
                      <Button size="sm" variant="soft" onClick={() => setItem(it.id, "approved")}>
                        <Check aria-hidden />
                        {t("topics.approve")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setItem(it.id, "rejected")}>
                        <X aria-hidden />
                        {t("topics.reject")}
                      </Button>
                    </>
                  ) : (
                    <Badge tone={it.status === "approved" ? "hint" : "neutral"}>{t(`topics.${it.status}`)}</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </Card>
    </li>
  );
}

function TopicDialog({ areaId, documents, topic, open, onClose, onSaved }: { areaId: string; documents: DocumentListItem[]; topic?: TopicItem | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const { t, tk } = useI18n();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [pages, setPages] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [lastKey, setLastKey] = useState<string | null>(null);

  const key = open ? (topic?.id ?? "new") : null;
  if (key !== lastKey) {
    setLastKey(key);
    if (open) {
      setTitle(topic?.title ?? "");
      setGoal(topic?.goal ?? "");
      setPages(new Set(topic?.sources.map((s) => `${s.documentId}:${s.pageNo}`) ?? []));
      setErrors({});
    }
  }

  const save = async () => {
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = "error.title_required";
    if (!goal.trim()) errs.goal = "error.goal_required";
    if (!pages.size) errs.pages = "error.source_required";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const refs = [...pages].map((p) => {
      const [documentId, n] = p.split(":");
      return { documentId, pageNo: Number(n) };
    });
    setBusy(true);
    try {
      if (topic) await api(`/api/topics/${topic.id}`, { method: "PATCH", json: { title, goal, pages: refs } });
      else await api(`/api/areas/${areaId}/topics/manual`, { json: { title, goal, pages: refs } });
      toast(t("areaForm.updated"));
      onSaved();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) setErrors(e.fieldErrors);
      else toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={topic ? t("common.edit") : t("topics.manual")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={save} disabled={busy}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field id="topic-title" label={t("topics.manualTitle")} error={errors.title ? tk(errors.title) : null}>
          <Input id="topic-title" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!errors.title} maxLength={120} />
        </Field>
        <Field id="topic-goal" label={t("topics.manualGoal")} error={errors.goal ? tk(errors.goal) : null}>
          <Textarea id="topic-goal" value={goal} onChange={(e) => setGoal(e.target.value)} aria-invalid={!!errors.goal} rows={2} maxLength={300} />
        </Field>
        <fieldset>
          <legend className="text-[0.9375rem] font-semibold">{t("topics.manualPages")}</legend>
          {errors.pages ? (
            <p role="alert" className="mt-1 text-[0.875rem] font-medium text-danger">
              {tk(errors.pages)}
            </p>
          ) : null}
          <div className="mt-2 max-h-64 space-y-3 overflow-y-auto">
            {documents.map((d) => (
              <div key={d.id}>
                <p className="text-[0.875rem] font-semibold text-muted">{d.originalName}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {d.pages
                    .filter((p) => p.charCount > 0)
                    .map((p) => {
                      const k = `${d.id}:${p.pageNo}`;
                      const on = pages.has(k);
                      return (
                        <label key={k} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[0.875rem] font-medium ring-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-brand ${on ? "bg-brand-soft text-brand-ink ring-brand/30" : "bg-surface ring-line-strong"}`}>
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={on}
                            onChange={() =>
                              setPages((s) => {
                                const n = new Set(s);
                                if (on) n.delete(k);
                                else n.add(k);
                                return n;
                              })
                            }
                          />
                          {t("common.pdfPage", { page: p.pageNo })}
                          {p.heading ? ` · ${p.heading}` : ""}
                        </label>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      </div>
    </Dialog>
  );
}
