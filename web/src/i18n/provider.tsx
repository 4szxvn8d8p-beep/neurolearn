"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_LOCALE, INTL, isLocale, LOCALE_STORAGE_KEY, lookup, MESSAGES, translate, type Locale, type MessageKey, type Params } from "./index";
import { useAudience } from "@/components/layout/audience";

type Ctx = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: MessageKey, params?: Params) => string;
  /** for dynamic keys coming from the server (error codes, reason codes) */
  tk: (key: string, params?: Params) => string;
  list: (key: MessageKey) => readonly string[];
  num: (n: number, opts?: Intl.NumberFormatOptions) => string;
  date: (d: string | number | Date, opts?: Intl.DateTimeFormatOptions) => string;
  relDays: (d: string | number | Date) => string;
};

const I18nContext = createContext<Ctx | null>(null);

/**
 * Central translation system. Switching the language only re-renders texts:
 * component state (inputs, source selection, progress) stays untouched.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  // the youngest age band gets simpler wording where a junior text exists
  const variant = useAudience().ageGroup === "junior" ? "junior" : "standard";

  useEffect(() => {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted preference once on mount
    if (isLocale(stored)) setLocaleState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === "fr" ? "fr" : INTL[locale];
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, l);
    // persist on the profile as well (fire and forget)
    fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ locale: l }) }).catch(() => {});
  }, []);

  const value = useMemo<Ctx>(() => {
    const intl = INTL[locale];
    return {
      locale,
      setLocale,
      t: (key, params) => translate(locale, key, params, variant),
      tk: (key, params) => translate(locale, key, params, variant),
      list: (key) => {
        const v = lookup(MESSAGES[locale], key);
        return Array.isArray(v) ? (v as string[]) : [];
      },
      // DE/FR: thousands separator as a narrow no-break space ("25 000"), as on maps; US English keeps "25,000"
      num: (n, opts) => new Intl.NumberFormat(intl, { maximumFractionDigits: 3, ...opts }).format(n).replace(/[’'\u00a0]/g, "\u202f"),
      date: (d, opts) => new Intl.DateTimeFormat(intl, opts ?? { dateStyle: "medium" }).format(new Date(d)),
      relDays: (d) => {
        const target = new Date(d);
        const now = new Date();
        const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
        const diff = Math.round((startOf(target) - startOf(now)) / 86400000);
        if (diff < 0) return translate(locale, "common.overdue");
        if (diff === 0) return translate(locale, "common.today");
        if (diff === 1) return translate(locale, "common.tomorrow");
        return translate(locale, "common.inDays", { n: diff });
      },
    };
  }, [locale, setLocale, variant]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("I18nProvider missing");
  return ctx;
}
