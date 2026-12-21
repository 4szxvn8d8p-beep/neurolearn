"use client";

import { useMemo, useState } from "react";
import { Check, Footprints, Package, RotateCcw, Zap, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { NETWORKS, type NetworkId, type Theme } from "@/domain/learning/networks";
import { Button } from "@/components/ui/button";

/** Look of each learning world: flat colours only. */
export const THEME_STYLE: Record<Theme, { Icon: LucideIcon; line: string; soft: string; chip: string; ink: string }> = {
  trail: { Icon: Footprints, line: "#07685A", soft: "bg-hint-soft", chip: "bg-hint text-white", ink: "text-hint-ink" },
  parcel: { Icon: Package, line: "#C26A1B", soft: "bg-warm-soft", chip: "bg-[#c26a1b] text-white", ink: "text-warm" },
  signal: { Icon: Zap, line: "#6A4FC0", soft: "bg-grape-soft", chip: "bg-grape text-white", ink: "text-grape" },
};

export function ThemeBadge({ id }: { id: NetworkId }) {
  const { tk } = useI18n();
  const theme = NETWORKS[id].theme;
  const st = THEME_STYLE[theme];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-3 text-[0.875rem] font-bold", st.soft, st.ink)}>
      <span className={cn("grid size-6 place-items-center rounded-full", st.chip)}>
        <st.Icon className="size-3.5" aria-hidden />
      </span>
      {tk(`test.theme.${theme}`)}
    </span>
  );
}

function StationChip({ k, branch }: { k: string; branch?: boolean }) {
  const { tk } = useI18n();
  return <span className={cn("inline-flex rounded-full px-3 py-1 font-bold", branch ? "bg-sun-soft text-sun-ink" : "bg-brand-soft text-brand-ink")}>{tk(`station.${k}`)}</span>;
}

/** Sketch: main route left to right with four stops, branch down from the second stop. */
function NetworkDiagram({ id }: { id: NetworkId }) {
  const { tk, t } = useI18n();
  const n = NETWORKS[id];
  const color = THEME_STYLE[n.theme].line;
  const labels = n.route.map((s) => tk(`station.${s}`));
  const [showText, setShowText] = useState(false);
  const xs = [60, 213, 366, 520];
  const y = 80;
  return (
    <figure className="space-y-2">
      <svg viewBox="0 0 580 250" role="img" aria-label={tk(`network.${id}`)} className="h-auto w-full max-w-2xl">
        <line x1={xs[0]} y1={y} x2={xs[3]} y2={y} stroke={color} strokeWidth="8" strokeLinecap="round" />
        <line x1={xs[1]} y1={y} x2={xs[1]} y2="196" stroke="#F7C548" strokeWidth="8" strokeLinecap="round" strokeDasharray="3 14" />
        {xs.slice(0, 3).map((x, i) => (
          <polygon key={i} points={`${x + 70},${y - 9} ${x + 86},${y} ${x + 70},${y + 9}`} fill={color} />
        ))}
        {xs.map((x, i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={i === 0 || i === 3 ? 20 : 16} fill="white" stroke={color} strokeWidth="7" />
            {i === 0 ? <circle cx={x} cy={y} r="7" fill={color} /> : null}
            <text x={x} y={y - 34} textAnchor="middle" fontSize="21" fontWeight="800" fill="#132E43">
              {labels[i]}
            </text>
          </g>
        ))}
        <circle cx={xs[1]} cy="196" r="16" fill="white" stroke="#E0A800" strokeWidth="7" />
        <text x={xs[1]} y="238" textAnchor="middle" fontSize="21" fontWeight="800" fill="#132E43">
          {tk(`station.${n.branch}`)}
        </text>
      </svg>
      <figcaption>
        <button type="button" className="text-[0.875rem] font-semibold text-brand hover:underline" aria-expanded={showText} onClick={() => setShowText((v) => !v)}>
          {showText ? t("learn.hideTextAlt") : t("learn.textAlt")}
        </button>
        {showText ? <p className="mt-1 text-[0.9375rem]">{tk(`network.${id}`)}</p> : null}
      </figcaption>
    </figure>
  );
}

/** Interactive: tap the stops in order, then the branch. Distractors are mixed in. */
function NetworkBuilder({ id }: { id: NetworkId }) {
  const { t, tk } = useI18n();
  const n = NETWORKS[id];
  const target = [...n.route, n.branch];
  // fixed mixed order, so the buttons never give the route away
  const pool = useMemo(() => [n.distractors[0], n.route[2], n.branch, n.route[0], n.distractors[1], n.route[3], n.route[1]], [n]);
  const [built, setBuilt] = useState<string[]>([]);
  const [wrong, setWrong] = useState(false);
  const complete = built.length === target.length;
  const tap = (s: string) => {
    if (complete) return;
    if (s === target[built.length]) {
      setBuilt((b) => [...b, s]);
      setWrong(false);
    } else setWrong(true);
  };
  const st = (k: string) => tk(`station.${k}`);
  return (
    <div className="space-y-4">
      <p className="text-[0.9375rem] text-ink-soft">{t("test.practiceInstruction")}</p>
      <p className="rounded-[var(--radius-md)] border-2 border-line bg-surface-2 px-4 py-3 font-semibold">
        {t("test.practiceRoute", { a: st(n.route[0]), b: st(n.route[1]), c: st(n.route[2]), d: st(n.route[3]), e: st(n.branch) })}
      </p>
      <div className="flex flex-wrap gap-2">
        {pool.map((s) => (
          <Button key={s} variant={built.includes(s) ? "soft" : "secondary"} disabled={built.includes(s) || complete} onClick={() => tap(s)}>
            {built.includes(s) ? <Check aria-hidden /> : null}
            {st(s)}
          </Button>
        ))}
      </div>
      <p aria-live="polite" className={cn("text-[0.9375rem] font-medium", wrong ? "text-warm" : complete ? "text-hint" : "text-muted")}>
        {wrong ? t("test.practiceWrong") : complete ? t("test.practiceDone") : t("test.practiceBuilt", { stations: built.map(st).join(" → ") || "–" })}
      </p>
      {built.length ? (
        <div className="flex flex-wrap items-center gap-2" aria-hidden>
          {built.map((s, i) => (
            <span key={s} className="flex animate-pop-in items-center gap-2">
              {i > 0 ? <span className="font-bold text-muted">{i === 4 ? `↳ ${st(n.route[1])} →` : "→"}</span> : null}
              <StationChip k={s} branch={i === 4} />
            </span>
          ))}
        </div>
      ) : null}
      {complete ? (
        <Button variant="ghost" size="sm" onClick={() => setBuilt([])}>
          <RotateCcw aria-hidden />
          {t("common.retry")}
        </Button>
      ) : null}
    </div>
  );
}

function NetworkText({ id }: { id: NetworkId }) {
  const { tk } = useI18n();
  return (
    <div className="rounded-[var(--radius-md)] border-2 border-line bg-surface-2 px-5 py-5 sm:px-7">
      <p className="prose-measure text-[1.25rem] leading-relaxed">{tk(`network.${id}`)}</p>
    </div>
  );
}

export function LearnMaterial({ format, id }: { format: string; id: NetworkId }) {
  if (format === "diagram") return <NetworkDiagram id={id} />;
  if (format === "practice") return <NetworkBuilder id={id} />;
  return <NetworkText id={id} />;
}
