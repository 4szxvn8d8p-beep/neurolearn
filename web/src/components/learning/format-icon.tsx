import { Clapperboard, FileText, Headphones, MousePointerClick, PenTool } from "lucide-react";
import { cn } from "@/lib/utils";

const MAP = {
  text: { Icon: FileText, cls: "bg-brand-soft text-brand" },
  diagram: { Icon: PenTool, cls: "bg-hint-soft text-hint" },
  audio: { Icon: Headphones, cls: "bg-grape-soft text-grape" },
  video: { Icon: Clapperboard, cls: "bg-coral-soft text-[#b0325f]" },
  practice: { Icon: MousePointerClick, cls: "bg-warm-soft text-warm" },
} as const;

export function FormatIcon({ format, size = "md" }: { format: string; size?: "md" | "lg" }) {
  const m = MAP[format as keyof typeof MAP] ?? MAP.text;
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-[10px]", size === "lg" ? "size-11 [&_svg]:size-5.5" : "size-9 [&_svg]:size-4.5", m.cls)}>
      <m.Icon />
    </span>
  );
}
