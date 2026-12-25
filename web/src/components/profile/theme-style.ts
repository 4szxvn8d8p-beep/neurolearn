import { Footprints, Gem, Package, Rocket, Zap, type LucideIcon } from "lucide-react";
import type { Theme } from "@/domain/learning/networks";

/** Look of each learning world: flat colours only. */
export const THEME_STYLE: Record<Theme, { Icon: LucideIcon; line: string; soft: string; chip: string; ink: string; sky: string; ground: string }> = {
  trail: { Icon: Footprints, line: "#07685A", soft: "bg-hint-soft", chip: "bg-hint text-white", ink: "text-hint-ink", sky: "#e6f2fb", ground: "#cde9dc" },
  parcel: { Icon: Package, line: "#C26A1B", soft: "bg-warm-soft", chip: "bg-[#c26a1b] text-white", ink: "text-warm", sky: "#fdf3e7", ground: "#f2dcc2" },
  signal: { Icon: Zap, line: "#6A4FC0", soft: "bg-grape-soft", chip: "bg-grape text-white", ink: "text-grape", sky: "#f3effc", ground: "#ddd3f6" },
  space: { Icon: Rocket, line: "#2452AC", soft: "bg-brand-soft", chip: "bg-brand text-white", ink: "text-brand-ink", sky: "#e4eafa", ground: "#c6d3f1" },
  treasure: { Icon: Gem, line: "#B0325F", soft: "bg-coral-soft", chip: "bg-[#b0325f] text-white", ink: "text-[#8f2449]", sky: "#e2f3f6", ground: "#f5e2ae" },
};
