"use client";

import { useState } from "react";
import { Download, MonitorSmartphone, Server, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { BROWSER_MODEL_SIZE_GB, deleteModel, loadModel, startHost } from "@/lib/webllm/host";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { useStatus } from "@/components/layout/status";
import { effectiveModelState, useBrowserModel } from "./browser-model";

function BrowserPanel() {
  const { t, num } = useI18n();
  const toast = useToast();
  const { phase, progress, stage, model, error, errorKind } = useBrowserModel();
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    await deleteModel();
    startHost();
    setBusy(false);
    toast(t("settings.browserDeleted"));
  };
  return (
    <div className="space-y-4">
      <p className="text-[0.9375rem] text-ink-soft">{t("settings.browserLead")}</p>
      {phase === "needs_download" ? (
        <div className="space-y-3 rounded-[var(--radius-md)] border-2 border-line bg-surface-2 p-4">
          <Button onClick={() => void loadModel()} data-testid="browser-model-load">
            <Download aria-hidden />
            {t("settings.browserDownload", { gb: num(BROWSER_MODEL_SIZE_GB[model]) })}
          </Button>
          <p className="text-[0.875rem] text-muted">{t("settings.browserDownloadNote")}</p>
        </div>
      ) : null}
      {phase === "loading" || phase === "checking" ? (
        <div className="space-y-2" role="status">
          <p className="font-semibold">{t("settings.browserLoading", { p: num(Math.round(progress * 100)) })}</p>
          <div className="h-3 overflow-hidden rounded-full bg-ink/[0.07]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={t("settings.model")}>
            <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${Math.max(2, progress * 100)}%` }} />
          </div>
          {stage ? <p className="text-[0.9375rem]">{t(`settings.browserStage.${stage}`)}</p> : null}
          <p className="text-[0.8125rem] text-muted">{t("settings.browserLoadingNote")}</p>
        </div>
      ) : null}
      {phase === "ready" ? <Notice tone="success">{t("settings.browserReady")}</Notice> : null}
      {phase === "standby" ? <Notice tone="info">{t("settings.browserStandby")}</Notice> : null}
      {phase === "unsupported" ? <Notice tone="warn">{t("settings.browserUnsupported")}</Notice> : null}
      {phase === "error" ? (
        <Notice tone="warn" action={<Button variant="secondary" size="sm" onClick={() => void loadModel()}>{t("common.retry")}</Button>}>
          <p>{t(`settings.browserErrorKind.${errorKind ?? "other"}`)}</p>
          {error ? (
            <details className="mt-2">
              <summary className="cursor-pointer text-[0.875rem] font-semibold">{t("settings.browserErrorDetail")}</summary>
              <p className="mt-1 break-words font-mono text-[0.8125rem]" data-testid="browser-model-error">
                {error}
              </p>
            </details>
          ) : null}
        </Notice>
      ) : null}
      {phase === "ready" ? null : <p className="text-[0.875rem] text-ink-soft">{t("settings.withoutAi")}</p>}
      <p className="text-[0.8125rem] text-muted">{t("settings.browserTabNote")}</p>
      {phase === "ready" || phase === "error" ? (
        <Button variant="ghost" size="sm" onClick={remove} disabled={busy}>
          <Trash2 aria-hidden />
          {t("settings.browserDelete")}
        </Button>
      ) : null}
    </div>
  );
}

/** Settings: which local model answers, and its state. */
export function ModelSettings() {
  const { t, tk } = useI18n();
  const toast = useToast();
  const { health, refresh } = useStatus();
  const [saving, setSaving] = useState(false);
  const local = useBrowserModel();
  if (!health) return null;
  const shown = effectiveModelState(health.model, local).state;
  const provider = health.model.provider;
  const choose = async (v: "browser" | "ollama") => {
    if (v === provider) return;
    setSaving(true);
    try {
      await api("/api/settings/ai", { method: "PUT", json: { provider: v } });
      await refresh();
      toast(t("common.saved"));
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-5">
      {provider !== "fake" ? (
        <Segmented
          label={t("settings.modelProvider")}
          value={provider}
          onChange={(v) => void choose(v)}
          options={[
            { value: "browser", label: t("settings.providerBrowser"), icon: <MonitorSmartphone className="size-4" aria-hidden />, disabled: saving },
            { value: "ollama", label: t("settings.providerOllama"), icon: <Server className="size-4" aria-hidden />, disabled: saving },
          ]}
        />
      ) : null}
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[10rem_1fr]">
        <dt className="text-muted">{t("settings.modelName")}</dt>
        <dd className="break-all font-mono text-[0.9375rem]">{provider === "browser" && local.phase !== "off" ? local.model : health.model.model}</dd>
        <dt className="text-muted">{t("settings.modelState")}</dt>
        <dd>
          <Badge tone={shown === "online" ? "hint" : "warn"}>{tk(`model.${shown}`)}</Badge>
        </dd>
      </dl>
      {provider === "browser" ? <BrowserPanel /> : null}
      {provider === "ollama" && health.model.state !== "online" ? (
        <Notice tone="info">
          <p>{t("model.offlineHint")}</p>
          <p className="mt-1 font-mono text-[0.875rem]">ollama pull {health.model.model}</p>
        </Notice>
      ) : null}
      {provider === "ollama" ? (
        <Button variant="secondary" size="sm" onClick={() => void refresh()}>
          {t("common.retry")}
        </Button>
      ) : null}
    </div>
  );
}
