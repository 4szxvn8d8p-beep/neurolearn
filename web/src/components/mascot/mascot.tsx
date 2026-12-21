"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type MascotMood = "happy" | "wave" | "think" | "cheer" | "encourage" | "sleep";

/**
 * Neo – NeuroLearn's own mascot: a friendly neuron with two dendrite
 * antennae. Original drawing (inline SVG, no external assets).
 *
 * Motion (all CSS, switched off by prefers-reduced-motion):
 * idle breathing + sway, blinking, glowing and wiggling antennae, swinging
 * arms, looking around; mood-specific motion (wave, cheer jump, think tilt,
 * sleep breathing). `interactive` makes the eyes follow the pointer and lets
 * a click/tap make Neo jump with a few sparks.
 */
export function Mascot({
  mood = "happy",
  size = 96,
  className,
  label,
  animated = true,
  interactive = false,
}: {
  mood?: MascotMood;
  size?: number;
  className?: string;
  /** accessible name; without it the drawing is decorative */
  label?: string;
  animated?: boolean;
  interactive?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const body = `neo-body-${uid}`;
  const shine = `neo-shine-${uid}`;
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState<{ x: number; y: number } | null>(null);
  const [boing, setBoing] = useState(0);

  // eyes follow the pointer (only when interactive and motion is allowed)
  useEffect(() => {
    if (!interactive || !animated) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.5);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 300);
        setLook({ x: (dx / d) * 2.6 * k, y: (dy / d) * 2.4 * k });
      });
    };
    const onLeave = () => setLook(null);
    window.addEventListener("pointermove", onMove);
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [interactive, animated]);

  const poke = useCallback(() => setBoing((n) => n + 1), []);

  const effective: MascotMood = boing > 0 && mood !== "sleep" ? "cheer" : mood;
  useEffect(() => {
    if (!boing) return;
    const id = setTimeout(() => setBoing(0), 1300);
    return () => clearTimeout(id);
  }, [boing]);

  const closed = effective === "sleep";
  const think = effective === "think";
  const tracking = look !== null && !think && !closed;
  const px = tracking ? look.x : think ? 2 : 0;
  const py = tracking ? look.y : think ? -3 : 0;
  const armUp = effective === "wave" || effective === "cheer";

  return (
    <svg
      ref={ref}
      viewBox="0 0 120 124"
      width={size}
      height={size * (124 / 120)}
      className={cn(
        "shrink-0 overflow-visible",
        animated && "neo-anim",
        animated && `neo-${effective}`,
        interactive && "cursor-pointer",
        className,
      )}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-mood={effective}
      onClick={interactive ? poke : undefined}
    >
      <defs>
        <radialGradient id={body} cx="38%" cy="30%" r="78%">
          <stop offset="0" stopColor="#7fa6f5" />
          <stop offset="0.55" stopColor="#3f71d8" />
          <stop offset="1" stopColor="#2452ac" />
        </radialGradient>
        <radialGradient id={shine} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fffbe6" />
          <stop offset="1" stopColor="#f7c548" />
        </radialGradient>
      </defs>

      {/* soft shadow on the ground, shrinks when Neo jumps */}
      <ellipse className="neo-shadow" cx="60" cy="118" rx="30" ry="4.5" fill="#132e43" opacity="0.12" />

      <g className="neo-body">
        {/* dendrites */}
        <g className="neo-antenna-l">
          <g fill="none" stroke="#2452ac" strokeWidth="4" strokeLinecap="round">
            <path d="M47 36 C44 26 40 20 33 13" />
            <path d="M40 22 C35 21 31 23 27 26" />
          </g>
          <circle className="neo-glow" cx="32" cy="12" r="6.5" fill={`url(#${shine})`} />
          <circle className="neo-glow-2" cx="26" cy="27" r="3.5" fill="#7fd6bf" />
        </g>
        <g className="neo-antenna-r">
          <g fill="none" stroke="#2452ac" strokeWidth="4" strokeLinecap="round">
            <path d="M73 36 C76 26 81 20 88 14" />
            <path d="M80 22 C85 20 90 21 94 24" />
          </g>
          <circle className="neo-glow-2" cx="89" cy="13" r="6.5" fill={`url(#${shine})`} />
          <circle className="neo-glow" cx="95" cy="25" r="3.5" fill="#7fd6bf" />
        </g>

        {/* feet */}
        <ellipse cx="47" cy="110" rx="10" ry="6" fill="#1d4594" />
        <ellipse cx="73" cy="110" rx="10" ry="6" fill="#1d4594" />

        {/* resting arms sit behind the body */}
        {effective !== "cheer" ? (
          <g className="neo-arm-l">
            <ellipse cx="20" cy="78" rx="7" ry="11" fill="#2f5fc4" transform="rotate(25 20 78)" />
          </g>
        ) : null}
        {!armUp ? (
          <g className="neo-arm-r">
            <ellipse cx="100" cy="78" rx="7" ry="11" fill="#2f5fc4" transform="rotate(-25 100 78)" />
          </g>
        ) : null}

        {/* body */}
        <path d="M60 30 C86 30 101 48 101 70 C101 93 83 108 60 108 C37 108 19 93 19 70 C19 48 34 30 60 30 Z" fill={`url(#${body})`} />
        <ellipse cx="60" cy="90" rx="24" ry="14" fill="#ffffff" opacity="0.13" />
        <ellipse cx="44" cy="44" rx="9" ry="5" fill="#ffffff" opacity="0.25" transform="rotate(-20 44 44)" />

        {/* raised arms are drawn in front of the body */}
        {effective === "cheer" ? (
          <g className="neo-arm-l-up">
            <ellipse cx="17" cy="50" rx="7.5" ry="12" fill="#3466cc" stroke="#2452ac" strokeWidth="1.5" transform="rotate(35 17 50)" />
          </g>
        ) : null}
        {armUp ? (
          <g className="neo-arm-r-up">
            <ellipse cx="103" cy="50" rx="7.5" ry="12" fill="#3466cc" stroke="#2452ac" strokeWidth="1.5" transform="rotate(-35 103 50)" />
          </g>
        ) : null}

        {/* eyes */}
        {closed ? (
          <g fill="none" stroke="#132e43" strokeWidth="3" strokeLinecap="round">
            <path d="M39 64 Q46 69 53 64" />
            <path d="M67 64 Q74 69 81 64" />
          </g>
        ) : (
          <g className="neo-blink">
            <ellipse cx="46" cy="63" rx="9" ry="10.5" fill="#fff" />
            <ellipse cx="74" cy="63" rx="9" ry="10.5" fill="#fff" />
            <g className={tracking || think ? undefined : "neo-look"} style={{ transform: `translate(${px}px, ${py}px)`, transition: "transform 120ms ease-out" }}>
              <circle cx="47" cy="65" r="5.2" fill="#132e43" />
              <circle cx="75" cy="65" r="5.2" fill="#132e43" />
              <circle cx="49" cy="62.5" r="1.8" fill="#fff" />
              <circle cx="77" cy="62.5" r="1.8" fill="#fff" />
            </g>
          </g>
        )}
        {effective === "encourage" ? (
          <g fill="none" stroke="#132e43" strokeWidth="2.5" strokeLinecap="round">
            <path d="M38 50 L52 48" />
            <path d="M82 50 L68 48" />
          </g>
        ) : null}

        {/* cheeks */}
        <ellipse className="neo-cheek" cx="35" cy="78" rx="6" ry="3.5" fill="#ff8a7a" opacity="0.6" />
        <ellipse className="neo-cheek" cx="85" cy="78" rx="6" ry="3.5" fill="#ff8a7a" opacity="0.6" />

        {/* mouth */}
        {effective === "cheer" ? (
          <g>
            <path d="M49 79 Q60 96 71 79 Z" fill="#132e43" />
            <path d="M54 87 Q60 92 66 87 Q60 85 54 87 Z" fill="#ff8a7a" />
          </g>
        ) : think ? (
          <ellipse cx="62" cy="83" rx="3.5" ry="3" fill="#132e43" />
        ) : closed ? (
          <ellipse className="neo-snore" cx="60" cy="83" rx="3.5" ry="2.5" fill="#132e43" />
        ) : effective === "encourage" ? (
          <path d="M53 82 Q60 86 67 82" fill="none" stroke="#132e43" strokeWidth="3" strokeLinecap="round" />
        ) : (
          <path d="M51 80 Q60 89 69 80" fill="none" stroke="#132e43" strokeWidth="3" strokeLinecap="round" />
        )}
      </g>

      {think ? (
        <g fill="#c5d3ee">
          <circle className="neo-dot-1" cx="104" cy="40" r="3" />
          <circle className="neo-dot-2" cx="111" cy="30" r="4.5" />
          <circle className="neo-dot-3" cx="116" cy="18" r="6" />
        </g>
      ) : null}
      {closed ? (
        <g fill="#7d8b98" fontWeight="700" fontFamily="var(--font-sans)">
          <text className="neo-z1" x="98" y="40" fontSize="12">z</text>
          <text className="neo-z2" x="106" y="28" fontSize="16">z</text>
        </g>
      ) : null}
      {effective === "cheer" ? (
        <g>
          <path className="neo-spark-1" fill="#f7c548" d="M10 20 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5 Z" />
          <path className="neo-spark-2" fill="#e8604c" d="M110 6 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 Z" />
          <path className="neo-spark-3" fill="#7fd6bf" d="M112 70 l1.6 3.2 3.2 1.6 -3.2 1.6 -1.6 3.2 -1.6 -3.2 -3.2 -1.6 3.2 -1.6 Z" />
          <path className="neo-spark-1" fill="#6a4fc0" d="M6 78 l1.6 3.2 3.2 1.6 -3.2 1.6 -1.6 3.2 -1.6 -3.2 -3.2 -1.6 3.2 -1.6 Z" />
        </g>
      ) : null}
    </svg>
  );
}
