"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Backpack, BookOpen, Check, FlaskConical, FolderOpen, GraduationCap, Lock, Microscope, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useApi } from "@/hooks/use-api";
import type { ProfileView } from "@/types/api";
import { cn } from "@/lib/utils";
import { AGE_GROUPS, testMinutes, testPlan, type AgeGroup } from "@/domain/learning/age";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { useAudience } from "@/components/layout/audience";
import { Mascot } from "@/components/mascot/mascot";

/** Flat colour and picture per age band. */
const AGE_STYLE: Record<AgeGroup, { Icon: LucideIcon; tile: string; ring: string }> = {
  junior: { Icon: Backpack, tile: "bg-sun text-ink", ring: "border-sun-ink bg-sun-soft shadow-[0_4px_0_var(--color-sun-ink)]" },
  middle: { Icon: BookOpen, tile: "bg-hint text-white", ring: "border-hint bg-hint-soft shadow-[0_4px_0_var(--color-hint)]" },
  senior: { Icon: GraduationCap, tile: "bg-grape text-white", ring: "border-grape bg-grape-soft shadow-[0_4px_0_var(--color-grape)]" },
};

/** Step 1: age band. It adapts the test and, for the youngest band, wording and text size. */
function AgeStep({ onDone }: { onDone: () => void }) {
  const { t, tk } = useI18n();
  const { ageGroup, setAgeGroup } = useAudience();
  const [choice, setChoice] = useState<AgeGroup | null>(ageGroup);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const next = async () => {
    if (!choice) {
      setErr("age.required");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await setAgeGroup(choice);
      onDone();
    } catch {
      setErr("error.generic");
      setBusy(false);
    }
  };
  return (
    <Card className="overflow-hidden">
      <div className="relative isolate overflow-hidden bg-ink px-6 py-8 text-white sm:px-10 sm:py-10">
        <span aria-hidden className="pointer-events-none absolute -right-14 -top-16 -z-10 size-52 rounded-full bg-brand" />
        <span aria-hidden className="pointer-events-none absolute -bottom-10 right-44 -z-10 size-20 rounded-full bg-sun" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="eyebrow text-[#9fd8c9]">{t("age.eyebrow", { n: 1 })}</p>
          <LanguageSwitch />
        </div>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Mascot mood={choice ? "cheer" : "wave"} size={112} label={t("mascot.label")} interactive />
          <div className="min-w-0">
            <p className="mb-3 inline-block rounded-[var(--radius-md)] rounded-bl-sm bg-white px-4 py-2 font-semibold text-ink" aria-live="polite">
              {choice ? tk(`age.neoSays.${choice}`) : t("mascot.hello")}
            </p>
            <h1 className="text-[2rem] font-extrabold leading-tight text-white sm:text-[2.5rem]">{t("age.question")}</h1>
            <p className="prose-measure mt-2 text-white/85">{t("age.lead")}</p>
          </div>
        </div>
      </div>
      <form
        className="space-y-6 px-6 py-8 sm:px-10"
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
      >
        <fieldset disabled={busy}>
          <legend className="sr-only">{t("age.question")}</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {AGE_GROUPS.map((g) => {
              const st = AGE_STYLE[g];
              const on = choice === g;
              return (
                <label
                  key={g}
                  data-testid={`age-${g}`}
                  className={cn(
                    "relative flex cursor-pointer flex-col gap-3 rounded-[var(--radius-lg)] border-2 p-4 transition-[border-color,background-color,transform] duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand active:translate-y-0.5 motion-reduce:transition-none sm:p-5",
                    on ? st.ring : "border-line bg-surface shadow-[0_4px_0_var(--color-line)] hover:border-line-strong",
                  )}
                >
                  <input type="radio" name="age" value={g} checked={on} onChange={() => setChoice(g)} className="sr-only" />
                  <span className="flex items-center justify-between">
                    <span className={cn("grid size-12 place-items-center rounded-[14px]", st.tile)}>
                      <st.Icon className="size-6" aria-hidden />
                    </span>
                    <span aria-hidden className={cn("grid size-7 place-items-center rounded-full border-2", on ? "border-ink bg-ink text-white" : "border-line-strong")}>
                      {on ? <Check className="size-4" /> : null}
                    </span>
                  </span>
                  <span>
                    <span className="block text-[1.5rem] font-black leading-tight">{tk(`age.group.${g}`)}</span>
                    <span className="block text-[0.9375rem] font-semibold text-ink-soft">{tk(`age.school.${g}`)}</span>
                  </span>
                  <span className="mt-auto border-t-2 border-dashed border-line pt-3 text-[0.875rem] text-muted">{tk(`age.adapt.${g}`)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        {err ? (
          <p role="alert" className="font-medium text-danger">
            {tk(err)}
          </p>
        ) : null}
        <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-[0.875rem] text-muted">
            <Lock className="size-4 shrink-0" aria-hidden />
            {t("welcome.privacy")}
          </p>
          <Button type="submit" size="lg" disabled={busy} data-testid="age-next">
            {t("age.next")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Step 2: short introduction, then the profile test or "later". */
function IntroStep({ onBack }: { onBack: () => void }) {
  const { t, tk } = useI18n();
  const { ageGroup } = useAudience();
  const AgeIcon = AGE_STYLE[ageGroup ?? "middle"].Icon;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const later = async () => {
    setBusy(true);
    await api("/api/profile", { method: "PATCH", json: { onboarding: "skipped" } }).catch(() => {});
    router.push("/");
  };
  const points = [
    { icon: FlaskConical, title: t("welcome.point1Title"), text: t("welcome.point1"), cls: "bg-brand-soft text-brand" },
    { icon: FolderOpen, title: t("welcome.point2Title"), text: t("welcome.point2"), cls: "bg-hint-soft text-hint" },
    { icon: Microscope, title: t("welcome.point3Title"), text: t("welcome.point3"), cls: "bg-grape-soft text-grape" },
  ];
  return (
    <Card className="overflow-hidden">
      <div className="relative overflow-hidden bg-ink px-6 py-10 text-white sm:px-10 sm:py-12">
        <div className="relative">
          <div className="mb-6 flex items-center justify-between gap-3">
            <p className="eyebrow text-[#9fd8c9]">{t("age.eyebrow", { n: 2 })}</p>
            <LanguageSwitch />
          </div>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Mascot mood="wave" size={112} label={t("mascot.label")} interactive />
            <div>
              <p className="mb-3 inline-block rounded-[var(--radius-md)] rounded-bl-sm bg-white px-4 py-2 font-semibold text-ink">{t("mascot.hello")}</p>
              <h1 className="text-[2rem] font-extrabold leading-tight text-white sm:text-[2.5rem]">{t("welcome.title")}</h1>
              <p className="prose-measure mt-3 text-[1.0625rem] text-white/85">{t("welcome.lead")}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-6 px-6 py-8 sm:px-10">
        {ageGroup ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-ink/[0.06] py-1 pl-1.5 pr-3 text-[0.875rem] font-bold" data-testid="age-chip">
              <span className={cn("grid size-6 place-items-center rounded-full", AGE_STYLE[ageGroup].tile)}>
                <AgeIcon className="size-3.5" aria-hidden />
              </span>
              {t("age.chosen", { group: tk(`age.group.${ageGroup}`) })}
            </span>
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-[0.875rem] font-semibold text-brand hover:underline">
              <ArrowLeft className="size-4" aria-hidden />
              {t("age.back")}
            </button>
          </div>
        ) : null}
        <ul className="grid gap-5 sm:grid-cols-3">
          {points.map((p) => (
            <li key={p.title} className="space-y-2">
              <span className={cn("grid size-10 place-items-center rounded-[12px]", p.cls)}>
                <p.icon className="size-5" aria-hidden />
              </span>
              <p className="font-semibold">{p.title}</p>
              <p className="text-[0.9375rem] text-muted">{p.text}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center">
          <Button size="lg" onClick={() => router.push("/profile/test")} data-testid="start-test">
            {t("welcome.start", { min: `${testMinutes(testPlan(ageGroup), 3)}–${testMinutes(testPlan(ageGroup), 5)}` })}
          </Button>
          <Button variant="ghost" size="lg" onClick={later} disabled={busy} data-testid="later">
            {t("welcome.later")}
          </Button>
        </div>
        <p className="flex items-center gap-2 text-[0.875rem] text-muted">
          <Lock className="size-4" aria-hidden />
          {t("welcome.privacy")}
        </p>
      </div>
    </Card>
  );
}

/** First start: age band first, then a short introduction. */
export function Welcome() {
  const router = useRouter();
  const [step, setStep] = useState<"age" | "intro">("age");
  const { data } = useApi<ProfileView>("/api/profile");
  // existing profiles that only lacked the age band go straight back to Today after choosing it
  const onlyAge = !!data && data.profile.onboarding !== "new" && data.profile.ageGroup === null;
  const afterAge = () => (onlyAge ? router.replace("/") : setStep("intro"));
  return <div className="mx-auto max-w-3xl">{step === "age" ? <AgeStep onDone={afterAge} /> : <IntroStep onBack={() => setStep("age")} />}</div>;
}
