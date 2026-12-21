"use client";

import { useState } from "react";
import { CalendarClock, CalendarDays, Info, Play } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { useStartSession } from "@/hooks/use-start-session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import type { ReviewItem } from "@/types/api";

/** Local "YYYY-MM-DDTHH:mm" for <input type="datetime-local">. */
export function toLocalInput(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function MoveReviewDialog({ review, onClose, onSaved }: { review: { id: string; effectiveDueAt: string } | null; onClose: () => void; onSaved: () => void }) {
  const { t, tk } = useI18n();
  const toast = useToast();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((review?.id ?? null) !== lastId) {
    setLastId(review?.id ?? null);
    if (review) {
      setValue(toLocalInput(review.effectiveDueAt));
      setError(null);
    }
  }
  const save = async () => {
    if (!review) return;
    const d = new Date(value);
    if (!value || Number.isNaN(d.getTime())) {
      setError("error.date_invalid");
      return;
    }
    setBusy(true);
    try {
      await api(`/api/reviews/${review.id}`, { method: "PATCH", json: { dueAt: d.toISOString() } });
      toast(t("reviews.movedToast"));
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? (e.fieldErrors?.dueAt ?? e.messageKey) : "error.generic");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={!!review}
      onClose={onClose}
      title={t("reviews.move")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={save} disabled={busy} data-testid="save-review-date">
            {t("reviews.moveSave")}
          </Button>
        </>
      }
    >
      <Field id="review-date" label={t("reviews.move")} error={error ? tk(error) : null} hint={t("reviews.intervals")}>
        <Input id="review-date" type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!!error} />
      </Field>
    </Dialog>
  );
}

export function ReviewsTab({ reviews, onChange }: { reviews: ReviewItem[]; onChange: () => void }) {
  const { t, date, relDays } = useI18n();
  const { start, busy } = useStartSession();
  const [moving, setMoving] = useState<ReviewItem | null>(null);

  return (
    <div className="space-y-4">
      <p className="flex gap-2 text-[0.9375rem] text-muted">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t("reviews.intervals")}
      </p>
      {reviews.length === 0 ? (
        <EmptyState icon={<CalendarClock />} title={t("reviews.empty")} />
      ) : (
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="font-semibold">{r.topicTitle}</p>
                  <p className="mt-0.5 text-[0.875rem] text-muted">
                    {date(r.effectiveDueAt, { dateStyle: "full", timeStyle: "short" })} · {relDays(r.effectiveDueAt)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge>{t("reviews.stage", { n: r.stage })}</Badge>
                    <Badge tone="brand">{t(`format.${r.originFormat}`)}</Badge>
                    {r.due ? <Badge tone="warm">{t("reviews.due")}</Badge> : null}
                    {r.overrideAt ? <Badge tone="neutral">{t("reviews.moved")}</Badge> : null}
                  </div>
                  {!r.due ? <p className="mt-1.5 text-[0.8125rem] text-subtle">{t("reviews.earlyNote")}</p> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setMoving(r)}>
                    <CalendarDays aria-hidden />
                    {t("reviews.move")}
                  </Button>
                  <Button size="sm" variant={r.due ? "primary" : "soft"} onClick={() => start(r.topicId, { kind: "review" })} disabled={busy}>
                    <Play aria-hidden />
                    {r.due ? t("reviews.startNow") : t("reviews.early")}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <MoveReviewDialog review={moving} onClose={() => setMoving(null)} onSaved={onChange} />
    </div>
  );
}
