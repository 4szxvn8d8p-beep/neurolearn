"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { effectiveModelState, useBrowserModel } from "@/components/ai/browser-model";
import { useStatus } from "./status";

export function ModelPill() {
  const { health } = useStatus();
  const { t, num } = useI18n();
  const local = useBrowserModel();
  if (!health) return null;
  const { state: st, progress } = effectiveModelState(health.model, local);
  return (
    <Link
      href="/settings#model"
      className="hidden items-center gap-2 rounded-full bg-white/8 px-3 py-1.5 text-[0.8125rem] font-semibold text-white/85 hover:bg-white/12 sm:inline-flex"
      title={health.model.label}
    >
      <span aria-hidden className={cn("size-2 rounded-full", st === "online" ? "bg-[#5fd0b2]" : st === "loading" ? "bg-sun" : "bg-[#f3b36b]")} />
      {t(`model.${st}`)}
      {st === "loading" ? <span className="tabular">{num(Math.round(progress * 100))} %</span> : null}
    </Link>
  );
}
