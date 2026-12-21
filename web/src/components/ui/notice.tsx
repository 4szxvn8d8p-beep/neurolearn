import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "info" | "success" | "warn" | "error" | "hint";
const styles: Record<Tone, string> = {
  info: "bg-brand-soft/70 text-brand-ink border-brand/15",
  hint: "bg-hint-soft text-hint-ink border-hint/15",
  success: "bg-hint-soft text-hint-ink border-hint/15",
  warn: "bg-warn-soft text-warn border-warn/20",
  error: "bg-danger-soft text-danger border-danger/20",
};
const icons: Record<Tone, ReactNode> = {
  info: <Info aria-hidden />,
  hint: <Info aria-hidden />,
  success: <CircleCheck aria-hidden />,
  warn: <TriangleAlert aria-hidden />,
  error: <CircleAlert aria-hidden />,
};

/** Text + symbol, never colour alone (spec page 7 "Fehler erhalten Text und Symbol"). */
export function Notice({ tone = "info", title, children, action, className, role }: { tone?: Tone; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string; role?: "alert" | "status" }) {
  return (
    <div role={role ?? (tone === "error" ? "alert" : "status")} className={cn("flex gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-[0.9375rem] [&>svg]:mt-0.5 [&>svg]:size-5 [&>svg]:shrink-0", styles[tone], className)}>
      {icons[tone]}
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="leading-relaxed">{children}</div> : null}
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </div>
  );
}
