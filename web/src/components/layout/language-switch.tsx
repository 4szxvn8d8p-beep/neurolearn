"use client";

import { LOCALES } from "@/i18n";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

const NAMES = { de: "Deutsch", en: "English", fr: "Français" } as const;

export function LanguageSwitch({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div role="group" aria-label={t("nav.language")} className={cn("flex items-center gap-0.5", className)}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-label={NAMES[l]}
          aria-pressed={locale === l}
          onClick={() => setLocale(l)}
          className={cn(
            "h-9 min-w-10 rounded-[10px] px-2 text-[0.875rem] font-bold uppercase tracking-wide transition-colors",
            tone === "dark"
              ? locale === l
                ? "bg-white/15 text-white"
                : "text-white/65 hover:bg-white/10 hover:text-white"
              : locale === l
                ? "bg-brand-soft text-brand-ink"
                : "text-muted hover:bg-ink/5 hover:text-ink",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
