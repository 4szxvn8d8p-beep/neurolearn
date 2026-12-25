export type TourStep = { key: "welcome" | "today" | "areas" | "flow" | "points" | "profile" | "settings" | "neo"; page: string; target: string | null };

export const TOUR_STEPS: readonly TourStep[] = [
  { key: "welcome", page: "/", target: null },
  { key: "today", page: "/", target: "next-step" },
  { key: "points", page: "/", target: "points" },
  { key: "areas", page: "/areas", target: "create-area" },
  { key: "flow", page: "/areas", target: null },
  { key: "profile", page: "/profile", target: "start-format" },
  { key: "settings", page: "/profile", target: "settings" },
  { key: "neo", page: "/profile", target: "neo" },
];

export type Box = { top: number; left: number; width: number; height: number };

export function placeCard(box: Box, card: { width: number; height: number }, view: { width: number; height: number }, gap = 16): { top: number; left: number } {
  const margin = 12;
  const clamp = (v: number, max: number) => Math.max(margin, Math.min(v, max));
  const below = box.top + box.height + gap;
  const above = box.top - gap - card.height;
  const top = below + card.height <= view.height - margin ? below : above >= margin ? above : view.height - card.height - margin;
  return { top: clamp(top, Math.max(margin, view.height - card.height - margin)), left: clamp(box.left + box.width / 2 - card.width / 2, Math.max(margin, view.width - card.width - margin)) };
}
