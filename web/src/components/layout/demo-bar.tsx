"use client";

import { Clock, FlaskConical, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useToast } from "@/components/ui/toast";
import { useStatus } from "./status";

/** Visible marker for the separate demo data set and the simulated demo clock. */
export function DemoBar() {
  const { t } = useI18n();
  const { health, refresh } = useStatus();
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const offset = health?.clock.offsetHours ?? 0;
  const setOffset = async (h: number) => {
    setBusy(true);
    try {
      await api("/api/demo/clock", { json: { offsetHours: h } });
      await refresh();
      window.dispatchEvent(new Event("neurolearn:refresh"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="bg-warn-soft text-warn">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-1.5 text-[0.8125rem] font-semibold sm:px-6">
        <span className="inline-flex items-center gap-1.5">
          <FlaskConical className="size-4" aria-hidden />
          {t("demo.banner")}
        </span>
        <span className="inline-flex items-center gap-1.5" role="status">
          <Clock className="size-4" aria-hidden />
          {offset ? t("demo.clockSimulated", { h: offset }) : t("demo.clockReal")}
        </span>
        <span className="ml-auto flex gap-1">
          <button type="button" disabled={busy} onClick={() => setOffset(offset + 25)} className="rounded-md px-2 py-0.5 underline-offset-2 hover:bg-warn/10 hover:underline">
            {t("demo.plus25")}
          </button>
          {offset ? (
            <button type="button" disabled={busy} onClick={() => setOffset(0)} className="rounded-md px-2 py-0.5 underline-offset-2 hover:bg-warn/10 hover:underline">
              {t("demo.resetClock")}
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (!window.confirm(t("demo.resetConfirm"))) return;
              setBusy(true);
              try {
                await api("/api/demo/reset", { json: {} });
                toast(t("demo.resetDone"));
                await refresh();
                router.push("/");
                window.dispatchEvent(new Event("neurolearn:refresh"));
              } finally {
                setBusy(false);
              }
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 underline-offset-2 hover:bg-warn/10 hover:underline"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {t("demo.reset")}
          </button>
        </span>
      </div>
    </div>
  );
}
