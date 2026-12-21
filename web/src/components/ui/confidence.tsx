"use client";

import { Annoyed, Frown, Laugh, Meh, Smile } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

const FACES = [Frown, Annoyed, Meh, Smile, Laugh];

/**
 * Optional confidence 1–5; clicking the selected value again clears it.
 * `faces` shows faces instead of digits (youngest age band); the stored value stays 1–5.
 */
export function ConfidenceScale({ value, onChange, label, disabled, compact, faces }: { value: number | null; onChange: (v: number | null) => void; label: string; disabled?: boolean; compact?: boolean; faces?: boolean }) {
  const { list } = useI18n();
  const labels = list("learn.confidenceLabels");
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-2 text-[0.9375rem] font-semibold text-ink">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => {
          const checked = value === n;
          const Face = FACES[n - 1];
          return (
            <label
              key={n}
              className={cn(
                "group relative flex cursor-pointer flex-col items-center rounded-[var(--radius-md)] border px-3 py-1.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-brand has-[:focus-visible]:outline-offset-2",
                compact ? "min-w-11" : "min-w-16",
                checked ? "border-brand bg-brand-soft text-brand-ink" : "border-line-strong bg-surface text-ink-soft hover:border-subtle",
              )}
            >
              <input
                type="radio"
                name={`confidence-${label}`}
                className="sr-only"
                checked={checked}
                onChange={() => onChange(n)}
                onClick={() => {
                  if (checked) onChange(null);
                }}
              />
              {faces ? (
                <>
                  <Face className="size-6" aria-hidden />
                  <span className="sr-only">{`${n} – ${labels[n - 1]}`}</span>
                </>
              ) : (
                <span className="text-base font-bold tabular">{n}</span>
              )}
              {!compact ? <span className="text-[0.6875rem] leading-tight">{labels[n - 1]}</span> : null}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
