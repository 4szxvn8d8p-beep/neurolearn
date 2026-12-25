"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import {
  ArrowRight,
  Award,
  BookHeart,
  CalendarCheck2,
  CalendarDays,
  Check,
  Compass,
  Footprints,
  Gauge,
  HandHelping,
  Layers,
  Lock,
  Medal,
  Repeat2,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { BadgeId } from "@/domain/gamification";
import type { GameData } from "@/types/api";
import { Mascot } from "@/components/mascot/mascot";
import { useGame } from "./game-provider";

export const BADGE_ICON: Record<BadgeId, LucideIcon> = {
  first_steps: Footprints,
  profile_explorer: Compass,
  bookworm: BookHeart,
  curious: HandHelping,
  mistake_explorer: Search,
  solo: Medal,
  honest: Gauge,
  review_hero: Repeat2,
  topic_collector: Layers,
  week_goal: CalendarDays,
  rhythm_4: CalendarCheck2,
  tasks_50: Award,
};

/** One calm tint per badge family (fills only; text stays in ink). */
const BADGE_TONE: Record<BadgeId, string> = {
  first_steps: "bg-brand-soft text-brand",
  profile_explorer: "bg-grape-soft text-grape",
  bookworm: "bg-coral-soft text-coral",
  curious: "bg-hint-soft text-hint",
  mistake_explorer: "bg-sun-soft text-sun-ink",
  solo: "bg-brand-soft text-brand",
  honest: "bg-grape-soft text-grape",
  review_hero: "bg-hint-soft text-hint",
  topic_collector: "bg-coral-soft text-coral",
  week_goal: "bg-hint-soft text-hint",
  rhythm_4: "bg-sun-soft text-sun-ink",
  tasks_50: "bg-brand-soft text-brand",
};

export function BadgeMedal({ id, earned, size = "md" }: { id: BadgeId; earned: boolean; size?: "sm" | "md" | "lg" }) {
  const Icon = earned ? BADGE_ICON[id] : Lock;
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full",
        size === "lg" ? "size-16 [&_svg]:size-8" : size === "sm" ? "size-9 border-2 border-surface [&_svg]:size-4.5" : "size-12 [&_svg]:size-6",
        earned ? BADGE_TONE[id] : "bg-ink/[0.05] text-subtle",
      )}
    >
      <Icon />
    </span>
  );
}

/** Level progress as a labelled bar. */
export function LevelBar({ game, className }: { game: GameData; className?: string }) {
  const { t, tk, num } = useI18n();
  const lv = game.level;
  const pct = Math.round(lv.progress * 100);
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-bold">
          {t("game.level", { n: lv.level })} <span className="font-semibold text-muted">· {tk(`game.levelName.${lv.key}`)}</span>
        </p>
        <p className="text-[0.875rem] font-semibold tabular text-muted">{t("game.xp", { n: num(game.xp) })}</p>
      </div>
      <div
        role="progressbar"
        aria-valuemin={lv.from}
        aria-valuemax={lv.to}
        aria-valuenow={game.xp}
        aria-valuetext={t("game.xpToNext", { n: lv.to - game.xp, level: lv.level + 1 })}
        aria-label={t("game.level", { n: lv.level })}
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink/[0.08]"
      >
        <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${Math.max(3, pct)}%` }} />
      </div>
      <p className="mt-1.5 text-[0.8125rem] text-muted">{t("game.xpToNext", { n: num(lv.to - game.xp), level: lv.level + 1 })}</p>
    </div>
  );
}

/** Seven day dots for the current week (Mon–Sun); any 3 days reach the goal. */
export function WeekDots({ game }: { game: GameData }) {
  const { t, list } = useI18n();
  const names = list("game.weekdays");
  return (
    <ol className="flex gap-1.5" aria-label={t("game.week")}>
      {game.week.days.map((on, i) => (
        <li key={i} className="flex flex-col items-center gap-1">
          <span
            className={cn(
              "grid size-8 place-items-center rounded-full border-2 text-[0.75rem] font-bold",
              on ? "border-hint bg-hint text-white" : i === game.week.todayIndex ? "border-ink/40 text-ink" : "border-line-strong text-subtle",
            )}
            role="img"
            aria-label={on ? t("game.dayLearned", { day: names[i] }) : t("game.dayOpen", { day: names[i] })}
          >
            {on ? <Check className="size-4" aria-hidden /> : null}
          </span>
          <span aria-hidden className={cn("text-[0.6875rem] font-semibold", i === game.week.todayIndex ? "text-ink" : "text-subtle")}>
            {names[i]}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Compact level/week chip for the header. */
export function GameChip() {
  const { game } = useGame();
  const { t } = useI18n();
  if (!game) return null;
  return (
    <Link
      href="/profile#badges"
      aria-label={t("game.headerChip", { level: game.level.level, xp: game.xp, days: game.week.count, goal: game.week.goal })}
      className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[0.8125rem] font-bold text-white hover:bg-white/15"
      data-testid="game-chip"
      data-tour="points"
    >
      <span aria-hidden>{t("game.levelShort", { n: game.level.level })}</span>
      <span className="h-3.5 w-px bg-white/25" aria-hidden />
      <span className="inline-flex items-center gap-1" aria-hidden>
        <CalendarDays className="size-4 text-[#9fd8c9]" />
        <span className="tabular">
          {game.week.count}/{game.week.goal}
        </span>
      </span>
    </Link>
  );
}

/** Level, weekly rhythm and badges in one calm card. */
export function GameStrip({ game }: { game: GameData }) {
  const { t, num } = useI18n();
  const recent = game.badges.filter((b) => b.earned).slice(-3);
  return (
    <section aria-label={t("game.yourDay")} className="rounded-[var(--radius-lg)] border border-line bg-surface shadow-[var(--shadow-card)]">
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:gap-8 sm:p-6">
        <LevelBar game={game} />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <p className="font-bold">{game.week.done ? t("game.weekDone") : t("game.week")}</p>
            <p className="text-[0.875rem] text-muted">{t("game.weekText", { a: num(game.week.count), n: game.week.goal })}</p>
          </div>
          <WeekDots game={game} />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 sm:px-6">
        <p className="text-[0.875rem] text-muted">{t("game.weekHint", { n: game.week.goal })}</p>
        <Link href="/profile#badges" className="group inline-flex items-center gap-2 text-[0.9375rem] font-semibold text-brand hover:underline">
          {recent.length ? (
            <span className="flex -space-x-2" aria-hidden>
              {recent.map((b) => (
                <BadgeMedal key={b.id} id={b.id} earned size="sm" />
              ))}
            </span>
          ) : null}
          {t("game.badges")} {t("game.badgesCount", { a: game.earnedCount, b: game.badges.length })}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

export function BadgeGrid({ game }: { game: GameData }) {
  const { t, tk } = useI18n();
  const list = useMemo(() => [...game.badges].sort((a, b) => Number(b.earned) - Number(a.earned)), [game.badges]);
  return (
    <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
      {list.map((b) => (
        <li
          key={b.id}
          className={cn("flex items-start gap-3 rounded-[var(--radius-md)] border p-4", b.earned ? "border-line bg-surface" : "border-line bg-surface-2")}
          data-badge={b.id}
          data-earned={b.earned}
        >
          <BadgeMedal id={b.id} earned={b.earned} />
          <div className="min-w-0">
            <p className={cn("font-bold leading-tight", !b.earned && "text-ink-soft")}>{tk(`badge.${b.id}.title`)}</p>
            <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted">{tk(`badge.${b.id}.text`)}</p>
            {b.earned ? (
              <p className="mt-1.5 inline-flex items-center gap-1 text-[0.75rem] font-semibold text-hint">
                <Check className="size-3.5" aria-hidden />
                {t("game.earned")}
              </p>
            ) : b.target > 1 ? (
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink/[0.08]" aria-hidden>
                  <div className="h-full rounded-full bg-subtle" style={{ width: `${(b.current / b.target) * 100}%` }} />
                </div>
                <span className="text-[0.75rem] font-semibold tabular text-subtle">
                  {b.current}/{b.target}
                </span>
              </div>
            ) : (
              <p className="mt-1.5 text-[0.75rem] font-semibold text-subtle">{t("game.locked")}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

const CONFETTI = ["#2452ac", "#f7c548", "#e8604c", "#07685a"];

/**
 * Non-blocking celebration card (level-up / new badge). It never covers
 * controls with an invisible layer: only the card itself takes clicks.
 */
export function CelebrationLayer() {
  const { celebration, dismiss } = useGame();
  const { t, tk } = useI18n();

  useEffect(() => {
    if (!celebration) return;
    const id = setTimeout(dismiss, 6000);
    return () => clearTimeout(id);
  }, [celebration, dismiss]);

  const pieces = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: 30 + ((i * 23) % 40),
        delay: (i % 6) * 0.1,
        color: CONFETTI[i % CONFETTI.length],
      })),
    [],
  );

  if (!celebration) return null;
  const title = celebration.kind === "level" ? t("game.levelUp", { n: celebration.level }) : t("game.newBadge");
  const text = celebration.kind === "level" ? t("game.levelUpText", { name: tk(`game.levelName.${celebration.key}`) }) : tk(`badge.${celebration.id}.title`);
  const sub = celebration.kind === "badge" ? tk(`badge.${celebration.id}.text`) : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" data-testid="celebration">
      <div aria-hidden>
        {pieces.map((p, i) => (
          <span key={i} className="confetti-piece" style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}s` }} />
        ))}
      </div>
      <div role="status" aria-live="polite" className="pointer-events-auto absolute left-1/2 top-20 w-[min(92vw,360px)] -translate-x-1/2 animate-pop-in rounded-[var(--radius-lg)] border border-line bg-surface p-4 pr-11 shadow-[var(--shadow-pop)]">
        <div className="flex items-center gap-3">
          {celebration.kind === "badge" ? <BadgeMedal id={celebration.id} earned size="lg" /> : <Mascot mood="cheer" size={64} />}
          <div className="min-w-0">
            <p className="text-[0.8125rem] font-semibold text-muted">{title}</p>
            <p className="text-[1.0625rem] font-bold leading-snug">{text}</p>
            {sub ? <p className="mt-0.5 text-[0.875rem] text-muted">{sub}</p> : null}
          </div>
        </div>
        <button type="button" onClick={dismiss} aria-label={t("common.close")} className="absolute right-2 top-2 grid size-9 place-items-center rounded-full text-muted hover:bg-ink/5">
          <X className="size-4.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
