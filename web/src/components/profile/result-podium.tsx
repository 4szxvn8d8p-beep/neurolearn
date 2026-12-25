"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { Move3d } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Mascot } from "@/components/mascot/mascot";
import { FormatIcon } from "@/components/learning/format-icon";

import type { Format } from "@/domain/learning/decision";
export type PodiumEntry = { format: Format; direct: { correct: number; total: number }; recall: { correct: number; total: number } };

/** Flat colours per face (front / side / top) – no gradients. */
const COLORS: Record<Format, { front: string; side: string; top: string; light: { front: string; side: string; top: string } }> = {
  text: { front: "#2452ac", side: "#1a3d82", top: "#5c84d4", light: { front: "#9bb5ea", side: "#7f9cd8", top: "#c3d3f4" } },
  diagram: { front: "#00806a", side: "#055246", top: "#3fb39c", light: { front: "#8fd3c3", side: "#6dbcaa", top: "#bfe8de" } },
  audio: { front: "#6a4fc0", side: "#4d3796", top: "#9782da", light: { front: "#c3b5ec", side: "#a897dd", top: "#ded5f6" } },
  video: { front: "#b0325f", side: "#7f2144", top: "#d16b90", light: { front: "#e8a9c0", side: "#d58ba6", top: "#f4d0dd" } },
  practice: { front: "#c26a1b", side: "#8a4a14", top: "#e59a57", light: { front: "#f0bf92", side: "#dba575", top: "#f7dcc2" } },
};

const MAX_H = 170; // px for 100 %
const MIN_H = 6;
const TILT = -20;

function Cuboid({ x, z, w, d, h, c, grown, delay }: { x: number; z: number; w: number; d: number; h: number; c: { front: string; side: string; top: string }; grown: boolean; delay: number }) {
  const face = (style: CSSProperties) => <div style={{ position: "absolute", ...style }} />;
  return (
    <div
      className="transition-[height] duration-[900ms] ease-out motion-reduce:transition-none"
      style={{ position: "absolute", bottom: 0, left: x - w / 2, width: w, height: grown ? h : MIN_H, transformStyle: "preserve-3d", transform: `translateZ(${z}px)`, transitionDelay: `${delay}ms` }}
    >
      {face({ inset: 0, background: c.front, transform: `translateZ(${d / 2}px)` })}
      {face({ inset: 0, background: c.front, transform: `translateZ(${-d / 2}px) rotateY(180deg)` })}
      {face({ top: 0, bottom: 0, left: (w - d) / 2, width: d, background: c.side, transform: `translateX(${w / 2}px) rotateY(90deg)` })}
      {face({ top: 0, bottom: 0, left: (w - d) / 2, width: d, background: c.side, transform: `translateX(${-w / 2}px) rotateY(-90deg)` })}
      {face({ left: 0, width: w, top: -d / 2, height: d, background: c.top, transform: "rotateX(90deg)" })}
    </div>
  );
}

/**
 * Results as a small 3D podium: per format a tall column (right after learning)
 * and a slim one (after the break), height = share of correct answers. Neo stands
 * on the column with the most hits. Rotate by dragging or with arrow keys.
 * A table gives the same numbers to screen readers.
 */
export function ResultPodium({ entries, winner }: { entries: PodiumEntry[]; winner: Format | null }) {
  // questions per format of this run (fewer for the youngest age band)
  const nDirect = Math.max(0, ...entries.map((e) => e.direct.total));
  const nLater = Math.max(0, ...entries.map((e) => e.recall.total));
  const { t, tk } = useI18n();
  const [ry, setRy] = useState(-24);
  const [grown, setGrown] = useState(false);
  const drag = useRef<{ x: number; start: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const clamp = (v: number) => Math.max(-65, Math.min(65, v));
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, start: ry };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (drag.current) setRy(clamp(drag.current.start + (e.clientX - drag.current.x) * 0.45));
  };
  const onUp = () => {
    drag.current = null;
    setDragging(false);
  };

  const n = entries.length;
  // five formats need more room: closer columns on a wider floor
  const wide = n > 3;
  const W = wide ? 610 : 480;
  const H = MAX_H + 70;
  const gap = wide ? 116 : 150;
  const height = (a: number, b: number) => (b > 0 ? Math.max(MIN_H, (a / b) * MAX_H) : MIN_H);

  return (
    <div>
      <div
        role="img"
        aria-label={t("test.result.visual.sceneLabel")}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setRy((v) => clamp(v - 10));
          if (e.key === "ArrowRight") setRy((v) => clamp(v + 10));
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        className="relative mx-auto h-[290px] w-full cursor-grab touch-pan-y select-none overflow-hidden rounded-[var(--radius-md)] outline-none focus-visible:ring-4 focus-visible:ring-brand/30 active:cursor-grabbing sm:h-[320px]"
        style={{ perspective: 1000 }}
        data-testid="result-podium"
      >
        <div className={`absolute left-1/2 top-[40%] origin-center max-sm:top-[44%] ${wide ? "max-sm:scale-[0.54]" : "max-sm:scale-[0.72]"}`} style={{ width: W, height: H, marginLeft: -W / 2, marginTop: -H / 2 }}>
          <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateX(${TILT}deg) rotateY(${ry}deg)`, transition: dragging ? "none" : "transform 300ms ease-out" }}>
            {/* floor */}
            <div style={{ position: "absolute", left: 0, width: W, top: H - 120, height: 240, background: "#dfe6f1", borderRadius: 28, transform: "rotateX(90deg)" }} />
            {entries.map((e, i) => {
              const cx = W / 2 + (i - (n - 1) / 2) * gap;
              const hd = height(e.direct.correct, e.direct.total);
              const hr = height(e.recall.correct, e.recall.total);
              const col = COLORS[e.format];
              return (
                <Fragment key={e.format}>
                  <Cuboid x={cx - 14} z={0} w={58} d={58} h={hd} c={col} grown={grown} delay={i * 160} />
                  <Cuboid x={cx + 38} z={22} w={28} d={28} h={hr} c={col.light} grown={grown} delay={i * 160 + 300} />
                  {/* label on the floor in front of the columns */}
                  <div
                    style={{ position: "absolute", left: cx - 60, width: 120, bottom: -6, transform: `translateZ(78px) rotateX(${-TILT}deg)`, transformOrigin: "bottom center" }}
                    className="flex flex-col items-center"
                  >
                    <span className="rounded-full bg-surface px-2.5 py-0.5 text-[0.875rem] font-black text-ink shadow-[0_2px_0_rgb(19_46_67/0.12)] tabular">
                      {e.direct.correct}/{e.direct.total}
                    </span>
                  </div>
                  {winner === e.format ? (
                    <div
                      className="transition-[bottom] duration-[900ms] ease-out motion-reduce:transition-none"
                      style={{ position: "absolute", left: cx - 14 - 40, width: 80, bottom: (grown ? hd : MIN_H) - 4, transform: `rotateY(${-ry}deg) rotateX(${-TILT}deg)`, transformOrigin: "bottom center", transitionDelay: `${i * 160}ms` }}
                      data-testid="podium-winner"
                    >
                      <Mascot mood="cheer" size={80} animated />
                    </div>
                  ) : null}
                </Fragment>
              );
            })}
          </div>
        </div>
        <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-2.5 py-1 text-[0.75rem] font-bold text-muted">
          <Move3d className="size-3.5" aria-hidden />
          {t("test.result.visual.drag")}
        </span>
      </div>

      {/* legend + format names */}
      <ul className={`mt-3 gap-2 text-center ${wide ? "flex flex-wrap justify-center gap-x-4 sm:grid sm:grid-cols-5" : "grid grid-cols-3"}`} aria-hidden>
        {entries.map((e) => (
          <li key={e.format} className={`flex items-center gap-1 ${wide ? "max-sm:gap-2 sm:flex-col" : "flex-col"}`}>
            <FormatIcon format={e.format} />
            <span className="text-[0.9375rem] font-extrabold">{tk(`format.${e.format}`)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[0.8125rem] font-semibold text-muted" aria-hidden>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3 rounded-[3px] bg-ink-soft" />
          {t("test.result.visual.legendDirect", { n: nDirect })}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2 rounded-[2px] bg-line-strong" />
          {t("test.result.visual.legendLater", { n: nLater })}
        </span>
      </div>

      {/* the wrapper is hidden, not the table: a table ignores the 1 px width and would widen the page */}
      <div className="sr-only">
      <table>
        <caption>{t("test.result.visual.tableCaption")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("test.result.visual.tableCaption")}</th>
            <th scope="col">{t("test.result.visual.legendDirect", { n: nDirect })}</th>
            <th scope="col">{t("test.result.visual.legendLater", { n: nLater })}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.format}>
              <th scope="row">{tk(`format.${e.format}`)}</th>
              <td>{t("common.of", { a: e.direct.correct, b: e.direct.total })}</td>
              <td>{t("common.of", { a: e.recall.correct, b: e.recall.total })}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
