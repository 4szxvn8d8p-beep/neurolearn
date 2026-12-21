"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

export type Health = {
  ok: boolean;
  db: boolean;
  fts: boolean;
  foreignKeys: boolean;
  model: {
    state: "online" | "offline" | "missing_model" | "config_error" | "needs_download" | "loading" | "unsupported";
    provider: "browser" | "ollama" | "fake";
    model: string;
    label: string;
    progress?: number;
  };
  mode: "normal" | "demo" | "test";
  clock: { simulated: boolean; offsetHours: number };
  limits: { maxUploadMb: number; maxPages: number };
};

const Ctx = createContext<{ health: Health | null; refresh: () => Promise<void> }>({ health: null, refresh: async () => {} });

/** App-wide system status (model availability, demo mode, demo clock). */
export function StatusProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<Health | null>(null);
  const refresh = useCallback(async () => {
    try {
      setHealth(await api<Health>("/api/health"));
    } catch {
      /* keep the last known state */
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load and polling
    void refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [refresh]);
  return <Ctx.Provider value={{ health, refresh }}>{children}</Ctx.Provider>;
}

export const useStatus = () => useContext(Ctx);
