"use client";

import { textLang } from "@/lib/text-lang";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { withBase } from "@/lib/base-path";
import { useRouteParams } from "@/lib/route-params";
import { ChevronLeft, ExternalLink, Info, TriangleAlert } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useApi } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/state";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { useToast } from "@/components/ui/toast";
import type { DocumentDetail } from "@/types/api";

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** Highlights the quoted evidence (whitespace-insensitive) inside the page text. */
function Highlighted({ text, quote }: { text: string; quote: string | null }) {
  const parts = useMemo(() => {
    if (!quote) return null;
    const q = norm(quote);
    if (!q) return null;
    // map every non-collapsed char of normalized text back to the original index
    const map: number[] = [];
    let flat = "";
    let prevSpace = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (/\s/.test(ch)) {
        if (!prevSpace && flat.length) {
          flat += " ";
          map.push(i);
        }
        prevSpace = true;
      } else {
        flat += ch;
        map.push(i);
        prevSpace = false;
      }
    }
    const at = flat.indexOf(q);
    if (at < 0) return null;
    const start = map[at];
    const end = map[at + q.length - 1] + 1;
    return [text.slice(0, start), text.slice(start, end), text.slice(end)] as const;
  }, [text, quote]);
  const { t } = useI18n();
  if (!parts) return <>{text}</>;
  return (
    <>
      {parts[0]}
      <mark id="evidence" className="rounded-[4px] bg-[#fde68a] px-0.5 text-ink ring-2 ring-[#f59e0b]/50" aria-label={t("doc.highlight")}>
        {parts[1]}
      </mark>
      {parts[2]}
    </>
  );
}

export function DocumentView({ params }: { params: Promise<{ id: string; docId: string }> }) {
  const { id, docId } = useRouteParams(params);
  const search = useSearchParams();
  const { t, tk } = useI18n();
  const toast = useToast();
  const { data, error, reload } = useApi<{ document: DocumentDetail }>(`/api/documents/${docId}`);
  const [selected, setSelected] = useState<Set<number> | null>(null);
  const [saving, setSaving] = useState(false);
  const focusPage = Number(search.get("page")) || null;
  const quote = search.get("q");
  const [active, setActive] = useState<number | null>(focusPage);
  const scrolled = useRef(false);

  const doc = data?.document;
  if (doc && selected === null) setSelected(new Set(doc.pages.filter((p) => p.selected).map((p) => p.pageNo)));
  if (doc && active === null && doc.pages.length) setActive(doc.pages[0].pageNo);

  useEffect(() => {
    if (!doc || scrolled.current) return;
    scrolled.current = true;
    requestAnimationFrame(() => document.getElementById("evidence")?.scrollIntoView({ block: "center" }));
  }, [doc, active]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!doc || !selected) return <PageSkeleton />;
  const page = doc.pages.find((p) => p.pageNo === active) ?? doc.pages[0];
  const dirty = doc.pages.some((p) => p.selected !== selected.has(p.pageNo));

  const save = async () => {
    setSaving(true);
    try {
      await api(`/api/documents/${docId}`, { method: "PATCH", json: { selected: [...selected].sort((a, b) => a - b) } });
      toast(t("doc.selectionSaved"));
      await reload();
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggle = (n: number) =>
    setSelected((s) => {
      const x = new Set(s);
      if (x.has(n)) x.delete(n);
      else x.add(n);
      return x;
    });

  return (
    <div className="space-y-5">
      <Link href={`/areas/${id}`} className="inline-flex items-center gap-1 text-[0.9375rem] font-semibold text-brand hover:underline">
        <ChevronLeft className="size-4" aria-hidden />
        {t("doc.backToArea")}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-[1.625rem] font-bold">{doc.originalName}</h1>
          <p className="mt-1 text-muted">{t("docs.selected", { a: selected.size, b: doc.pages.length })}</p>
        </div>
        <a href={withBase(`/api/documents/${docId}/file#page=${page?.pageNo ?? 1}`)} target="_blank" rel="noreferrer" className={buttonClass("secondary")}>
          <ExternalLink aria-hidden />
          {t("common.openOriginal")}
        </a>
      </div>

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <Card className="h-fit p-4">
          <fieldset>
            <legend className="font-semibold">{t("doc.pagesTitle")}</legend>
            <p className="mt-1 text-[0.875rem] text-muted">{t("doc.selectionHelp")}</p>
            <div className="mt-3 flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setSelected(new Set(doc.pages.filter((p) => p.charCount > 0).map((p) => p.pageNo)))}>
                {t("doc.selectAll")}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                {t("doc.selectNone")}
              </Button>
            </div>
            <ul className="mt-2 max-h-[50vh] space-y-1 overflow-y-auto lg:max-h-[60vh]">
              {doc.pages.map((p) => (
                <li key={p.pageNo} className={cn("flex items-center gap-2 rounded-[var(--radius-md)] px-2 py-1.5", active === p.pageNo && "bg-brand-soft/70")}>
                  <input
                    id={`sel-${p.pageNo}`}
                    type="checkbox"
                    className="size-4.5 accent-[var(--color-brand)]"
                    checked={selected.has(p.pageNo)}
                    disabled={p.charCount === 0}
                    onChange={() => toggle(p.pageNo)}
                  />
                  <label htmlFor={`sel-${p.pageNo}`} className="sr-only">
                    {t("common.pdfPage", { page: p.pageNo })}
                  </label>
                  <button type="button" onClick={() => setActive(p.pageNo)} aria-current={active === p.pageNo ? "page" : undefined} className="min-w-0 flex-1 truncate text-left text-[0.9375rem]">
                    <span className="font-semibold">{t("common.pdfPage", { page: p.pageNo })}</span>
                    {p.heading ? <span className="text-muted"> · {p.heading}</span> : null}
                  </button>
                  {p.warning ? <TriangleAlert className="size-4 shrink-0 text-warn" aria-label={p.warning === "no_text" ? t("doc.noText") : t("doc.columns")} /> : null}
                </li>
              ))}
            </ul>
            <Button className="mt-3 w-full" onClick={save} disabled={!dirty || saving} data-testid="save-selection">
              {t("doc.saveSelection")}
            </Button>
          </fieldset>
        </Card>

        {page ? (
          <Card className="min-w-0 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[1.125rem] font-semibold">{t("doc.pageLabel", { page: page.pageNo })}</h2>
              {page.heading ? <Badge tone="brand">{page.heading}</Badge> : null}
              {!selected.has(page.pageNo) ? <Badge>{t("doc.selectNone")}</Badge> : null}
              {page.warning === "columns" ? <Badge tone="warn">{t("doc.columns")}</Badge> : null}
            </div>
            {page.charCount === 0 ? (
              <p className="mt-4 text-muted">{t("doc.noText")}</p>
            ) : (
              <div className="prose-measure mt-4 whitespace-pre-line text-[1.0625rem] leading-relaxed text-ink" lang={textLang(page.text)} data-testid="page-text">
                <Highlighted text={page.text} quote={page.pageNo === focusPage ? quote : null} />
              </div>
            )}
            <p className="mt-6 flex gap-2 border-t border-line pt-4 text-[0.8125rem] text-muted">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("doc.physicalNote")}
            </p>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
