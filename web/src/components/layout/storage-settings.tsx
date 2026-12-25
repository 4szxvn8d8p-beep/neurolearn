"use client";

import { useEffect, useRef, useState } from "react";
import { Download, HardDrive, ShieldCheck, Upload } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { protectStorage, storageInfo, type StorageInfo } from "@/lib/browser-storage";
import { Button } from "@/components/ui/button";
import { CardSection } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";

/** Browser version: what is stored, protection from automatic clearing, backup and restore. */
export function StorageSettings() {
  const { t, tk, num } = useI18n();
  const toast = useToast();
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void storageInfo().then((i) => active && setInfo(i));
    return () => {
      active = false;
    };
  }, []);

  const protect = async () => {
    setDenied(!(await protectStorage()));
    setInfo(await storageInfo());
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.messageKey : "error.generic");
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const res = await fetch("/api/backup", { cache: "no-store" });
      if (!res.ok) throw new Error("backup_failed");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      const d = new Date();
      a.href = url;
      a.download = `neurolearn-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.neurolearn`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    });

  const restore = (f: File) =>
    run(async () => {
      if (!window.confirm(t("settings.backupConfirm"))) return;
      await api("/api/backup", { body: f });
      toast(t("settings.backupRestored"));
      // every view must read the restored data
      window.location.reload();
    });

  return (
    <CardSection id="s-storage" title={t("settings.storageTitle")} action={<HardDrive className="size-5 text-muted" aria-hidden />}>
      <div className="space-y-4">
        <p className="text-[0.9375rem] text-ink-soft">{t("settings.storageText")}</p>
        {info?.usage != null ? <p className="text-[0.9375rem]">{t("settings.storageUsed", { mb: num(Math.round(info.usage / 1e5) / 10) })}</p> : null}
        {info?.protected ? (
          <p className="flex items-center gap-2 text-[0.9375rem] font-semibold text-hint">
            <ShieldCheck className="size-4.5 shrink-0" aria-hidden />
            {t("settings.storageProtected")}
          </p>
        ) : info ? (
          <div className="space-y-2">
            <Button variant="secondary" size="sm" onClick={() => void protect()}>
              <ShieldCheck aria-hidden />
              {t("settings.storageProtect")}
            </Button>
            {denied ? <Notice tone="info">{t("settings.storageProtectDenied")}</Notice> : null}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={() => void save()} disabled={busy} data-testid="backup-save">
            <Download aria-hidden />
            {t("settings.backupSave")}
          </Button>
          <Button variant="secondary" onClick={() => file.current?.click()} disabled={busy}>
            <Upload aria-hidden />
            {t("settings.backupRestore")}
          </Button>
          <input
            ref={file}
            type="file"
            accept=".neurolearn"
            className="sr-only"
            tabIndex={-1}
            aria-label={t("settings.backupRestore")}
            data-testid="backup-file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void restore(f);
            }}
          />
        </div>
        {error ? <Notice tone="error">{tk(error)}</Notice> : null}
        <p className="text-[0.875rem] text-muted">{t("settings.backupNote")}</p>
        <p className="text-[0.875rem] text-muted">{t("settings.network")}</p>
      </div>
    </CardSection>
  );
}
