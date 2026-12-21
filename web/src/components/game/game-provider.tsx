"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useStatus } from "@/components/layout/status";
import type { GameData } from "@/types/api";
import type { BadgeId, LevelKey } from "@/domain/gamification";

export type Celebration = { kind: "level"; level: number; key: LevelKey } | { kind: "badge"; id: BadgeId };

type Ctx = {
  game: GameData | null;
  refresh: () => Promise<void>;
  celebration: Celebration | null;
  dismiss: () => void;
};

const GameCtx = createContext<Ctx>({ game: null, refresh: async () => {}, celebration: null, dismiss: () => {} });

type Seen = { level: number; badges: BadgeId[] };

/**
 * Loads the learner's game state and notices what is new since the last
 * visit (level-ups, badges). The last seen state lives in localStorage per
 * mode, so demo data never triggers celebrations in the normal app.
 */
export function GameProvider({ children }: { children: ReactNode }) {
  const { health } = useStatus();
  const mode = health?.mode ?? null;
  const [game, setGame] = useState<GameData | null>(null);
  const [queue, setQueue] = useState<Celebration[]>([]);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (!mode || busy.current) return;
    busy.current = true;
    try {
      const tz = -new Date().getTimezoneOffset();
      const g = await api<GameData>(`/api/gamification?tz=${tz}`);
      setGame(g);
      const key = `neurolearn.game.seen.${mode}`;
      const earned = g.badges.filter((b) => b.earned).map((b) => b.id);
      const raw = window.localStorage.getItem(key);
      const seen: Seen | null = raw ? (JSON.parse(raw) as Seen) : null;
      if (seen) {
        const fresh: Celebration[] = [];
        if (g.level.level > seen.level) fresh.push({ kind: "level", level: g.level.level, key: g.level.key });
        for (const id of earned) if (!seen.badges.includes(id)) fresh.push({ kind: "badge", id });
        if (fresh.length) setQueue((q) => [...q, ...fresh]);
      }
      window.localStorage.setItem(key, JSON.stringify({ level: g.level.level, badges: earned } satisfies Seen));
    } catch {
      /* the game layer is optional: keep the last state */
    } finally {
      busy.current = false;
    }
  }, [mode]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load once the mode is known
    void refresh();
    const h = () => void refresh();
    window.addEventListener("neurolearn:refresh", h);
    window.addEventListener("neurolearn:game", h);
    window.addEventListener("focus", h);
    return () => {
      window.removeEventListener("neurolearn:refresh", h);
      window.removeEventListener("neurolearn:game", h);
      window.removeEventListener("focus", h);
    };
  }, [refresh]);

  const dismiss = useCallback(() => setQueue((q) => q.slice(1)), []);

  return <GameCtx.Provider value={{ game, refresh, celebration: queue[0] ?? null, dismiss }}>{children}</GameCtx.Provider>;
}

export const useGame = () => useContext(GameCtx);

/** Tell the game layer that something worth points may have happened. */
export function notifyGame() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("neurolearn:game"));
}
