"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { EXAM_TYPES } from "@/domain/exam";
import { useAudience } from "@/components/layout/audience";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { AreaListItem } from "@/types/api";

const Schema = z.object({
  title: z.string().trim().min(1, "error.title_required").max(120, "error.title_too_long"),
  kind: z.enum(["subject", "topic", "exam"]),
  description: z.string().max(500, "error.too_long"),
  examAt: z.string(),
  examType: z.enum(["", ...EXAM_TYPES]),
});
type Values = z.infer<typeof Schema>;

const toDate = (ms: number | null | undefined) => (ms ? new Date(ms).toISOString().slice(0, 10) : "");

/** Create or edit a learning area. Validated in the browser and again on the server. */
export function AreaFormDialog({ open, onClose, onSaved, area }: { open: boolean; onClose: () => void; onSaved: (id: string) => void; area?: Pick<AreaListItem, "id" | "title" | "kind" | "description" | "examAt" | "examType"> | null }) {
  const { t, tk, list } = useI18n();
  const { ageGroup } = useAudience();
  const toast = useToast();
  const form = useForm<Values>({ resolver: zodResolver(Schema), defaultValues: { title: "", kind: "exam", description: "", examAt: "", examType: "" } });
  const isExam = useWatch({ control: form.control, name: "kind" }) === "exam";
  const { register, handleSubmit, formState, reset, setError } = form;

  useEffect(() => {
    if (open) reset({ title: area?.title ?? "", kind: area?.kind ?? "exam", description: area?.description ?? "", examAt: toDate(area?.examAt), examType: area?.examType ?? "" });
  }, [open, area, reset]);

  const submit = handleSubmit(async (v) => {
    const body = { title: v.title, kind: v.kind, description: v.description || null, examAt: v.examAt || null, examType: v.kind === "exam" ? v.examType || null : null };
    try {
      if (area) {
        await api(`/api/areas/${area.id}`, { method: "PATCH", json: body });
        toast(t("areaForm.updated"));
        onSaved(area.id);
      } else {
        const res = await api<{ id: string }>("/api/areas", { json: body });
        toast(t("areaForm.created"));
        onSaved(res.id);
      }
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors) {
        for (const [k, msg] of Object.entries(e.fieldErrors)) setError(k as keyof Values, { message: msg });
      } else setError("root", { message: e instanceof ApiError ? e.messageKey : "error.generic" });
    }
  });

  const err = (k: keyof Values) => (formState.errors[k]?.message ? tk(String(formState.errors[k]?.message)) : null);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={area ? t("areaForm.editTitle") : t("areaForm.createTitle")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={formState.isSubmitting}>
            {area ? t("common.save") : t("areas.create")}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field id="area-title" label={t("areaForm.title")} error={err("title")}>
          <Input id="area-title" autoFocus list="area-subjects" autoComplete="off" placeholder={t("areaForm.titlePlaceholder")} aria-invalid={!!formState.errors.title} aria-describedby={formState.errors.title ? "area-title-error" : undefined} {...register("title")} />
          <datalist id="area-subjects">
            {list("areaForm.subjects").map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
        <Field id="area-kind" label={t("areaForm.kind")}>
          <Select id="area-kind" {...register("kind")}>
            <option value="subject">{t("kind.subject")}</option>
            <option value="topic">{t("kind.topic")}</option>
            <option value="exam">{t("kind.exam")}</option>
          </Select>
        </Field>
        {isExam ? (
          <Field id="area-exam-type" label={t("areaForm.examType")} optional={t("common.optional")}>
            <Select id="area-exam-type" {...register("examType")}>
              <option value="">{t("areaForm.examTypeNone")}</option>
              {EXAM_TYPES.filter((x) => x !== "ap_exam" || ageGroup === "senior" || area?.examType === x).map((x) => (
                <option key={x} value={x}>
                  {t(`examType.${x}`)}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <Field id="area-exam" label={t("areaForm.examAt")} optional={t("common.optional")} error={err("examAt")}>
          <Input id="area-exam" type="date" {...register("examAt")} />
        </Field>
        <Field id="area-desc" label={t("areaForm.description")} optional={t("common.optional")} error={err("description")}>
          <Textarea id="area-desc" rows={3} {...register("description")} />
        </Field>
        {formState.errors.root?.message ? (
          <p role="alert" className="text-[0.9375rem] font-medium text-danger">
            {tk(formState.errors.root.message)}
          </p>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
