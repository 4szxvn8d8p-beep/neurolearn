"use client";

import { CircleCheck, CircleX, Compass, Cpu, Database, Globe, ShieldCheck, Users } from "lucide-react";
import { ModelSettings } from "@/components/ai/model-settings";
import { useI18n } from "@/i18n/provider";
import { CardSection } from "@/components/ui/card";
import { LoadingBlock } from "@/components/ui/state";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { AGE_GROUPS, type AgeGroup } from "@/domain/learning/age";
import { useAudience } from "./audience";
import { LanguageSwitch } from "./language-switch";
import { useStatus } from "./status";
import { useTour } from "@/components/tour/tour";
import { Button } from "@/components/ui/button";
import { StorageSettings } from "./storage-settings";
import { IS_STATIC } from "@/lib/base-path";

function Ok({ ok }: { ok: boolean }) {
  const { t } = useI18n();
  return ok ? (
    <span className="inline-flex items-center gap-1.5 font-semibold text-hint">
      <CircleCheck className="size-4" aria-hidden />
      {t("settings.ok")}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 font-semibold text-danger">
      <CircleX className="size-4" aria-hidden />
      {t("settings.fail")}
    </span>
  );
}

/** Age band: adapts the profile test, the wording and the text size. */
function AgeSetting() {
  const { t, tk } = useI18n();
  const { ageGroup, setAgeGroup } = useAudience();
  const toast = useToast();
  const change = async (g: AgeGroup) => {
    try {
      await setAgeGroup(g);
      toast(t("age.saved"));
    } catch {
      toast(t("error.generic"), "error");
    }
  };
  return (
    <>
      <Segmented<AgeGroup> label={t("age.settingsTitle")} value={ageGroup} onChange={change} options={AGE_GROUPS.map((g) => ({ value: g, label: tk(`age.group.${g}`) }))} />
      <p className="mt-3 text-[0.9375rem] text-muted">
        {ageGroup ? tk(`age.adapt.${ageGroup}`) : t("age.notSet")}. {t("age.settingsNote")}
      </p>
    </>
  );
}

export function SettingsView() {
  const { t } = useI18n();
  const { health } = useStatus();
  const tour = useTour();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-[2rem] font-black sm:text-[2.375rem]"><span className="title-mark">{t("settings.title")}</span></h1>
      <CardSection id="s-lang" title={t("settings.language")} action={<Globe className="size-5 text-muted" aria-hidden />}>
        <LanguageSwitch tone="light" />
        <p className="mt-3 text-[0.9375rem] text-muted">{t("settings.languageNote")}</p>
      </CardSection>
      <CardSection id="s-age" title={t("age.settingsTitle")} action={<Users className="size-5 text-muted" aria-hidden />}>
        <AgeSetting />
      </CardSection>
      <CardSection id="s-tour" title={t("tour.settingsTitle")} action={<Compass className="size-5 text-muted" aria-hidden />}>
        <p className="mb-3 text-[0.9375rem] text-ink-soft">{t("tour.offerText")}</p>
        <Button variant="secondary" onClick={tour.start} data-testid="settings-tour">
          {t("tour.again")}
        </Button>
      </CardSection>
      <div id="model">
        <CardSection id="s-model" title={t("settings.model")} action={<Cpu className="size-5 text-muted" aria-hidden />}>
          {!health ? <LoadingBlock /> : <ModelSettings />}
        </CardSection>
      </div>
      <CardSection id="s-data" title={t("settings.data")} action={<ShieldCheck className="size-5 text-muted" aria-hidden />}>
        <p className="text-[0.9375rem] text-ink-soft">{t("settings.dataText")}</p>
      </CardSection>
      {IS_STATIC ? <StorageSettings /> : null}
      <CardSection id="s-health" title={t("settings.health")} action={<Database className="size-5 text-muted" aria-hidden />}>
        {!health ? (
          <LoadingBlock />
        ) : (
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted">{t("settings.mode")}</dt>
            <dd className="font-semibold">{t(`settings.modes.${health.mode}`)}</dd>
            <dt className="text-muted">{t("settings.db")}</dt>
            <dd>
              <Ok ok={health.db && health.foreignKeys} />
            </dd>
            <dt className="text-muted">{t("settings.fts")}</dt>
            <dd>
              <Ok ok={health.fts} />
            </dd>
            <dt className="text-muted">PDF</dt>
            <dd>{t("settings.limits", { mb: health.limits.maxUploadMb, pages: health.limits.maxPages })}</dd>
          </dl>
        )}
      </CardSection>
    </div>
  );
}
