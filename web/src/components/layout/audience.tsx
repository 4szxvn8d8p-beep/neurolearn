"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isAgeGroup, testPlan, type AgeGroup, type TestPlan } from "@/domain/learning/age";

type Ctx = {
  ageGroup: AgeGroup | null;
  plan: TestPlan;
  setAgeGroup: (g: AgeGroup) => Promise<void>;
};

const AudienceContext = createContext<Ctx | null>(null);
const STORAGE_KEY = "neurolearn.ageGroup";

export function AudienceProvider({ children }: { children: ReactNode }) {
  const [ageGroup, setState] = useState<AgeGroup | null>(null);
  const chosen = useRef(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted value once on mount
    if (isAgeGroup(stored)) setState(stored);
    let cancelled = false;
    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { profile?: { ageGroup?: unknown } } | null) => {
        if (cancelled || chosen.current || !d?.profile) return;
        const g = isAgeGroup(d.profile.ageGroup) ? d.profile.ageGroup : null;
        setState(g);
        if (g) window.localStorage.setItem(STORAGE_KEY, g);
        else window.localStorage.removeItem(STORAGE_KEY);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (ageGroup) document.documentElement.dataset.age = ageGroup;
    else delete document.documentElement.dataset.age;
  }, [ageGroup]);

  const setAgeGroup = useCallback(async (g: AgeGroup) => {
    const res = await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ageGroup: g }) });
    if (!res.ok) throw new Error("save_failed");
    chosen.current = true;
    setState(g);
    window.localStorage.setItem(STORAGE_KEY, g);
  }, []);

  const value = useMemo<Ctx>(() => ({ ageGroup, plan: testPlan(ageGroup), setAgeGroup }), [ageGroup, setAgeGroup]);
  return <AudienceContext.Provider value={value}>{children}</AudienceContext.Provider>;
}

export function useAudience(): Ctx {
  const ctx = useContext(AudienceContext);
  if (!ctx) throw new Error("AudienceProvider missing");
  return ctx;
}

