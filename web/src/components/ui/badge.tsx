import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "brand" | "hint" | "warm" | "danger" | "warn";
const tones: Record<Tone, string> = {
  neutral: "bg-ink/[0.06] text-ink-soft",
  brand: "bg-brand-soft text-brand-ink",
  hint: "bg-hint-soft text-hint-ink",
  warm: "bg-warm-soft text-warm",
  danger: "bg-danger-soft text-danger",
  warn: "bg-warn-soft text-warn",
};

export function Badge({ tone = "neutral", children, className, icon }: { tone?: Tone; children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold whitespace-nowrap [&_svg]:size-3.5", tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}
