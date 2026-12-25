"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CircleAlert, FileText, FileUp, Info, Loader2, Trash2, TriangleAlert } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api, ApiError, uploadWithProgress } from "@/lib/api";
import { IS_STATIC } from "@/lib/base-path";
import { protectStorage } from "@/lib/browser-storage";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { EmptyState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useStatus } from "@/components/layout/status";
import type { DocumentListItem, UploadResult } from "@/types/api";

type Upload = { name: string; phase: "uploading" | "processing"; progress: number };

export function MaterialTab({ areaId, documents, onChange }: { areaId: string; documents: DocumentListItem[]; onChange: () => void }) {
  const { t, tk, date } = useI18n();
  const toast = useToast();
  const { health } = useStatus();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [error, setError] = useState<{ key: string; extra: Record<string, string | number> } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const maxMb = health?.limits.maxUploadMb ?? 10;
  const maxPages = health?.limits.maxPages ?? 40;

  const send = async (file: File) => {
    setError(null);
    setNotice(null);
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      setError({ key: "error.unsupported_type", extra: {} });
      return;
    }
    if (file.size > maxMb * 1024 * 1024) {
      setError({ key: "error.too_large", extra: { limitMb: maxMb } });
      return;
    }
    setUpload({ name: file.name, phase: "uploading", progress: 0 });
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await uploadWithProgress<UploadResult>(`/api/areas/${areaId}/documents`, form, (p) =>
        setUpload((u) => (u ? { ...u, progress: p, phase: p >= 100 ? "processing" : "uploading" } : u)),
      );
      // now there is something to lose: ask the browser to keep the site data
      if (IS_STATIC) void protectStorage();
      if (res.data.duplicate) setNotice(t("docs.duplicate", { name: res.data.document.originalName }));
      else toast(t("docs.imported", { name: res.data.document.originalName, n: res.data.document.pageCount ?? 0 }));
      onChange();
    } catch (e) {
      if (e instanceof ApiError) setError({ key: e.messageKey, extra: e.extra as Record<string, string | number> });
      else setError({ key: "error.generic", extra: {} });
      onChange();
    } finally {
      setUpload(null);
      if (input.current) input.current.value = "";
    }
  };

  const remove = async (d: DocumentListItem) => {
    if (!window.confirm(t("docs.deleteDocConfirm"))) return;
    try {
      await api(`/api/documents/${d.id}`, { method: "DELETE" });
      toast(t("docs.deletedDoc"));
      onChange();
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    }
  };

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f && !upload) void send(f);
        }}
        className={cn(
          "relative flex flex-col items-center gap-3 rounded-[var(--radius-lg)] border-2 border-dashed px-6 py-8 text-center transition-colors",
          drag ? "border-brand bg-brand-soft/60" : "border-line-strong bg-surface hover:border-brand/40",
        )}
        data-testid="dropzone"
      >
        {upload ? (
          <div className="w-full max-w-sm space-y-3" role="status" aria-live="polite">
            <p className="flex items-center justify-center gap-2 font-semibold">
              <Loader2 className="size-5 animate-spin text-brand" aria-hidden />
              {upload.name}
            </p>
            <div className="h-2.5 overflow-hidden rounded-full bg-ink/[0.07]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={upload.progress} aria-label={t("docs.upload")}>
              <div className={cn("h-full rounded-full bg-brand transition-[width]", upload.phase === "processing" && "animate-pulse")} style={{ width: `${upload.progress}%` }} />
            </div>
            <p className="text-[0.9375rem] text-muted">{upload.phase === "uploading" ? t("docs.uploading", { p: upload.progress }) : t("docs.processing")}</p>
          </div>
        ) : (
          <>
            <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
              <FileUp className="size-6" aria-hidden />
            </span>
            <div>
              <p className="font-semibold">{t("docs.dropzone")}</p>
              <p className="mt-1 text-[0.875rem] text-muted">{t("docs.dropzoneHint", { mb: maxMb, pages: maxPages })}</p>
            </div>
            <Button onClick={() => input.current?.click()} data-testid="choose-file">
              {t("docs.choose")}
            </Button>
            <label htmlFor="pdf-input" className="sr-only">
              {t("docs.upload")}
            </label>
            <input
              ref={input}
              id="pdf-input"
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void send(f);
              }}
            />
          </>
        )}
      </div>

      {error ? (
        <Notice tone="error" action={<Button variant="secondary" size="sm" onClick={() => setError(null)}>{t("common.close")}</Button>}>
          {tk(error.key, error.extra)}
        </Notice>
      ) : null}
      {notice ? <Notice tone="info">{notice}</Notice> : null}

      {documents.length === 0 ? (
        <EmptyState icon={<FileText />} title={t("docs.empty")}>
          {t("docs.emptyText")}
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {documents.map((d) => {
            const warnings = d.pages.filter((p) => p.warning);
            return (
              <li key={d.id}>
                <Card className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start gap-3">
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-[10px]", d.state === "failed" ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand")}>
                      {d.state === "failed" ? <CircleAlert className="size-5" aria-hidden /> : <FileText className="size-5" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold">{d.originalName}</p>
                      <p className="mt-0.5 text-[0.875rem] text-muted">
                        {date(d.createdAt)}
                        {d.pageCount ? ` · ${t("docs.pages", { n: d.pageCount })}` : ""}
                        {d.state === "ready" ? ` · ${t("docs.selected", { a: d.selectedPages.length, b: d.pages.length })}` : ""}
                      </p>
                      {d.state === "failed" ? <p className="mt-1 text-[0.875rem] font-medium text-danger">{tk(`error.${d.errorCode ?? "import_failed"}`)}</p> : null}
                      {warnings.some((p) => p.warning === "no_text") ? (
                        <p className="mt-1.5 flex items-center gap-1.5 text-[0.875rem] text-warn">
                          <TriangleAlert className="size-4 shrink-0" aria-hidden />
                          {t("docs.warning.page_no_text")}
                        </p>
                      ) : null}
                      {warnings.some((p) => p.warning === "columns") ? (
                        <p className="mt-1.5 flex items-center gap-1.5 text-[0.875rem] text-warn">
                          <TriangleAlert className="size-4 shrink-0" aria-hidden />
                          {t("docs.warning.page_columns")}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={d.state === "ready" ? "hint" : d.state === "failed" ? "danger" : "brand"}>{t(`docs.state.${d.state}`)}</Badge>
                      {d.state === "ready" ? (
                        <Link href={`/areas/${areaId}/documents/${d.id}`} className="inline-flex h-9 items-center rounded-[var(--radius-md)] px-3 text-[0.9375rem] font-semibold text-brand hover:bg-brand-soft">
                          {t("docs.preview")}
                        </Link>
                      ) : null}
                      <Button variant="ghost" size="sm" onClick={() => remove(d)} aria-label={`${t("docs.deleteDoc")}: ${d.originalName}`}>
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <p className="flex gap-2 text-[0.875rem] text-muted">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t("docs.oneNote")}
      </p>
    </div>
  );
}
