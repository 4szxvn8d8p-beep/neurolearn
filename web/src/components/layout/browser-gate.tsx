"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { BASE_PATH, IS_STATIC } from "@/lib/base-path";
import { DEFAULT_LOCALE, isLocale, LOCALE_STORAGE_KEY, translate, type Locale } from "@/i18n";
import { paramsFromPath } from "@/lib/route-params";

type State = "starting" | "ready" | "unsupported" | "failed";

/**
 * Browser version only (GitHub Pages): starts the service worker that answers /api
 * and shows the app once it controls this page. On the local server this renders
 * its children directly.
 */
export function BrowserGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() => (IS_STATIC ? "starting" : "ready"));
  // same start language as the app: the saved choice, otherwise English (also when prerendering)
  const locale = useSyncExternalStore<Locale>(noSubscribe, savedLocale, () => DEFAULT_LOCALE);

  useEffect(() => {
    if (!IS_STATIC) return;
    let cancelled = false;
    const set = (s: State) => {
      if (!cancelled) setState(s);
    };
    start().then(set, () => set("failed"));
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "ready") return children;
  const t = (k: string) => translate(locale, `browser.${k}`);
  const title = state === "starting" ? t("preparing") : state === "unsupported" ? t("unsupported") : t("failed");
  const hint = state === "starting" ? t("preparingHint") : state === "unsupported" ? t("unsupportedHint") : t("failedHint");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6" aria-busy={state === "starting"} aria-live="polite">
      <h1 className="text-2xl font-bold text-ink">{title}</h1>
      <p className="text-ink-soft">{hint}</p>
      {state === "starting" ? <div className="h-2 w-full animate-pulse rounded-full bg-brand-soft motion-reduce:animate-none" /> : null}
      {state === "failed" ? (
        <button type="button" onClick={() => window.location.reload()} className="self-start rounded-[var(--radius-md)] bg-brand px-4 py-2 font-semibold text-white">
          {t("reload")}
        </button>
      ) : null}
    </main>
  );
}

const noSubscribe = () => () => {};

function savedLocale(): Locale {
  const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  return isLocale(saved) ? saved : DEFAULT_LOCALE;
}

/**
 * Makes sure the service worker controls this page. On the first visit it is
 * installed and claims the page; only a deep link (which the host answered with
 * its 404 page) is reloaded so the worker can serve the right page.
 */
async function start(): Promise<State> {
  if (!("serviceWorker" in navigator) || !("indexedDB" in window)) return "unsupported";
  const sw = navigator.serviceWorker;
  if (sw.controller) return "ready";
  const claimed = new Promise<void>((resolve) => sw.addEventListener("controllerchange", () => resolve(), { once: true }));
  const registration = await sw.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` });
  // after a forced reload the worker is already active but does not control this page: ask it to
  registration.active?.postMessage("claim");
  if (!(await within(claimed, START_TIMEOUT_MS))) return "failed";
  if (Object.keys(paramsFromPath(window.location.pathname)).length > 0) {
    window.location.reload();
    return "starting";
  }
  return "ready";
}

/** Generous for slow connections (the worker is about 1 MB compressed), but never endless. */
const START_TIMEOUT_MS = 60_000;

function within(p: Promise<void>, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const id = setTimeout(() => resolve(false), ms);
    void p.then(() => {
      clearTimeout(id);
      resolve(true);
    });
  });
}
