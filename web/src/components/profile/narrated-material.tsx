"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Anchor, Archive, BicepsFlexed, Bridge, Captions, Castle, Container, Database, DoorOpen, Earth, Eye, House, Moon, Pause, Play, Rocket, RotateCcw, Satellite, Split, Tractor,
  TreePalm, Umbrella, Volcano, Warehouse, Waves, Mountain, Flame, Zap, MapPin, type LucideIcon,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useNarration } from "@/hooks/use-narration";
import { AUDIO_CUES } from "@/domain/learning/audio-cues";
import { NETWORKS, type NetworkId } from "@/domain/learning/networks";
import { withBase } from "@/lib/base-path";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/mascot/mascot";
import { cn } from "@/lib/utils";
import { THEME_STYLE } from "./theme-style";

const STATION_ICON: Record<string, LucideIcon> = {
  gate: DoorOpen, lake: Waves, bridge: Bridge, tower: Castle, farm: Tractor,
  depot: Warehouse, sorting: Split, harbour: Container, door: House, locker: Archive,
  eye: Eye, spark: Zap, wave: Waves, arm: BicepsFlexed, memory: Database,
  launchpad: Rocket, moonbase: Moon, orbit: Satellite, planet: Earth, comet: Flame,
  beach: Umbrella, cave: Mountain, palms: TreePalm, volcano: Volcano, wreck: Anchor,
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const REDUCED = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(REDUCED);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

const ROUTE = [[105, 262], [255, 186], [415, 262], [540, 176]] as const;
const BRANCH = [350, 66] as const;
/** seconds a move takes; it ends when the voice names the stop */
const MOVE = 0.9;

type Point = readonly [number, number];
const between = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** The film: every stop appears when the voice names it, a traveller moves along the route. */
function Film({ id, time, cues }: { id: NetworkId; time: number; cues: readonly number[] }) {
  const { t, tk } = useI18n();
  const reduced = useReducedMotion();
  const n = NETWORKS[id];
  const st = THEME_STYLE[n.theme];
  const step = (cue: number) => {
    const k = Math.min(1, Math.max(0, (time - cue + MOVE) / MOVE));
    return reduced ? Math.floor(k) : k * k * (3 - 2 * k);
  };
  const legs = [1, 2, 3].map((i) => ({ from: ROUTE[i - 1], to: ROUTE[i], k: step(cues[i]) }));
  const current = [...legs].reverse().find((l) => l.k > 0);
  const traveller = current ? between(current.from, current.to, current.k) : ROUTE[0];
  const side = step(cues[5]);
  const onBranch = time >= cues[4];
  const stops = [...n.route.map((key, i) => ({ key, at: ROUTE[i] as Point, cue: cues[i] })), { key: n.branch, at: BRANCH as Point, cue: cues[5] }];
  return (
    <svg viewBox="0 0 640 330" role="img" aria-label={t("test.player.filmLabel")} className="block h-auto w-full" data-testid="film">
      <rect width="640" height="330" fill={st.sky} />
      <path d="M0 214 Q160 168 320 210 T640 196 V330 H0 Z" fill={st.ground} />
      {legs.map(({ from, to, k }, i) => {
        const end = between(from, to, k);
        return k > 0 ? <line key={i} x1={from[0]} y1={from[1]} x2={end[0]} y2={end[1]} stroke={st.line} strokeWidth="9" strokeLinecap="round" /> : null;
      })}
      {side > 0 ? <line x1={ROUTE[1][0]} y1={ROUTE[1][1]} x2={between(ROUTE[1], BRANCH, side)[0]} y2={between(ROUTE[1], BRANCH, side)[1]} stroke="#E0A800" strokeWidth="9" strokeLinecap="round" strokeDasharray="2 15" /> : null}
      {stops.map(({ key, at, cue }, i) => {
        if (time < cue - 0.05) return null;
        const Icon = STATION_ICON[key] ?? MapPin;
        const active = i === 1 && onBranch && side < 1;
        return (
          <g key={key}>
            <circle cx={at[0]} cy={at[1]} r={active ? 36 : 31} fill="#fff" stroke={i === 4 ? "#E0A800" : st.line} strokeWidth="6" />
            <Icon x={at[0] - 17} y={at[1] - 17} width={34} height={34} color="#132E43" aria-hidden />
            <text x={at[0]} y={at[1] + 56} textAnchor="middle" fontSize="20" fontWeight="800" fill="#132E43" stroke="#fff" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke">
              {tk(`station.${key}`)}
            </text>
          </g>
        );
      })}
      {time > 0 ? <Traveller at={side > 0 ? between(ROUTE[1], BRANCH, side) : onBranch ? ROUTE[1] : traveller} Icon={st.Icon} color={st.line} /> : null}
    </svg>
  );
}

function Traveller({ at, Icon, color }: { at: Point; Icon: LucideIcon; color: string }) {
  return (
    <g transform={`translate(${at[0]} ${at[1] - 44})`}>
      <circle r="17" fill={color} stroke="#fff" strokeWidth="4" />
      <Icon x={-9} y={-9} width={18} height={18} color="#fff" aria-hidden />
    </g>
  );
}

/** Audio or video version of a world. Same sentences as the text version, spoken by the same recording. */
export function NarratedMaterial({ id, video, paused }: { id: NetworkId; video: boolean; paused: boolean }) {
  const { t, tk, locale } = useI18n();
  const p = useNarration(withBase(`/audio/test/${id}-${locale}.mp3`), paused);
  const [captions, setCaptions] = useState(false);
  const cues = AUDIO_CUES[id][locale];
  const sentences = tk(`network.${id}`).split(/(?<=\.)\s+/);
  const caption = sentences[p.time < cues[4] - 0.7 ? 0 : 1];

  if (p.failed) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] bg-warm-soft p-4 font-semibold text-warm">
        {t("test.player.error")}
        <Button variant="secondary" size="sm" onClick={p.retry}>
          <RotateCcw aria-hidden />
          {t("common.retry")}
        </Button>
      </div>
    );
  }
  return (
    <div className="max-w-2xl space-y-4" data-testid={video ? "video-player" : "audio-player"}>
      <p className="text-[0.9375rem] text-ink-soft">{video ? t("test.player.videoHint") : t("test.player.audioHint")}</p>
      <div className="overflow-hidden rounded-[var(--radius-lg)] border-2 border-line">
        {video ? (
          <div className="relative">
            <Film id={id} time={p.time} cues={cues} />
            {!p.playing && (p.time === 0 || p.ended) ? (
              // before the start and after the end the picture is covered: otherwise the last frame would simply be the sketch
              <button type="button" onClick={p.restart} className="absolute inset-0 grid place-items-center bg-ink text-white" data-testid="film-cover">
                <span className="flex flex-col items-center gap-3 font-bold">
                  <span className="grid size-16 place-items-center rounded-full bg-sun text-ink">{p.ended ? <RotateCcw className="size-7" aria-hidden /> : <Play className="size-7" aria-hidden />}</span>
                  {p.ended ? t("test.player.again") : t("test.player.play")}
                </span>
              </button>
            ) : null}
          </div>
        ) : (
          <div className="flex items-center justify-center gap-3 bg-grape-soft px-4 py-8 sm:gap-6">
            <Mascot mood={p.playing ? "happy" : "think"} size={96} className="shrink-0" />
            <div className="flex h-16 items-center gap-1 sm:gap-1.5" aria-hidden>
              {[26, 44, 60, 36, 52, 64, 40, 56, 30, 46, 22].map((h, i) => (
                <span key={i} className={cn("w-1.5 rounded-full sm:w-2 bg-grape", p.playing ? "motion-safe:animate-pulse" : "opacity-40")} style={{ height: h, animationDelay: `${i * 110}ms` }} />
              ))}
            </div>
          </div>
        )}
        {/* below the picture, so the captions never cover a stop */}
        {video && captions ? <p className="min-h-16 bg-ink px-4 py-2.5 text-center text-[0.9375rem] font-semibold text-white">{p.time > 0 && !p.ended ? caption : null}</p> : null}
        <div className="flex flex-wrap items-center gap-3 border-t-2 border-line bg-surface px-4 py-3">
          <Button onClick={p.ended ? p.restart : p.toggle} data-testid="play">
            {p.playing ? <Pause aria-hidden /> : p.ended ? <RotateCcw aria-hidden /> : <Play aria-hidden />}
            {p.playing ? t("test.player.pause") : p.ended ? t("test.player.again") : t("test.player.play")}
          </Button>
          <Button variant="ghost" size="sm" onClick={p.restart} aria-label={t("test.player.restart")} title={t("test.player.restart")}>
            <RotateCcw aria-hidden />
          </Button>
          <input
            type="range"
            min={0}
            max={p.duration || 1}
            step={0.1}
            value={Math.min(p.time, p.duration || 1)}
            onChange={(e) => p.seek(Number(e.target.value))}
            aria-label={t("test.player.position")}
            aria-valuetext={`${clock(p.time)} / ${clock(p.duration)}`}
            className="h-6 min-w-24 flex-1 accent-brand"
          />
          <span className="text-[0.875rem] font-semibold text-muted tabular" data-testid="play-time">
            {clock(p.time)} / {clock(p.duration)}
          </span>
          {video ? (
            <Button variant={captions ? "soft" : "ghost"} size="sm" onClick={() => setCaptions((v) => !v)} aria-pressed={captions}>
              <Captions aria-hidden />
              {t("test.player.captions")}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
