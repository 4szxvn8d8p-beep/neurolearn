"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Option<T extends string> = { value: T; label: ReactNode; icon?: ReactNode; disabled?: boolean };

/** Radio group styled as a segmented control. Arrow keys move the selection. */
export function Segmented<T extends string>({ value, onChange, options, label, className, size = "md" }: { value: T | null; onChange: (v: T) => void; options: Option<T>[]; label: string; className?: string; size?: "sm" | "md" }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const idx = options.findIndex((o) => o.value === value);
  const move = (dir: number) => {
    let i = idx;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (!options[i].disabled) break;
    }
    onChange(options[i].value);
    refs.current[i]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex flex-wrap gap-1 rounded-[var(--radius-md)] bg-ink/[0.05] p-1", className)}>
      {options.map((o, i) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={o.disabled}
            tabIndex={checked || (idx < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                move(1);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                move(-1);
              }
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[10px] font-semibold transition-all [&_svg]:size-4",
              size === "sm" ? "h-8 px-2.5 text-[0.875rem]" : "h-10 px-3.5 text-[0.9375rem]",
              checked ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
              o.disabled && "opacity-40",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
