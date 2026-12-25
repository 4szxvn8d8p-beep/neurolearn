"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CircleCheck, Compass, Dumbbell, FolderPlus, Upload, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { placeCard, TOUR_STEPS, type Box } from "@/domain/tour";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Mascot } from "@/components/mascot/mascot";

const TourContext = createContext<{ start: () => void }>({ start: () => {} });
export const useTour = () => useContext(TourContext);

/** Loading pages may need a moment before the element of a step exists. */
const FIND_MS = 4000;

/** The same mark can exist twice (desktop and phone navigation, hidden visited pages): take the visible one. */
function findTarget(name: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

const samePage = (a: string, b: string) => a.replace(/\/+$/, "") === b.replace(/\/+$/, "");

export function TourProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState<number | null>(null);
  const value = useMemo(() => ({ start: () => setStep(0) }), []);
  const close = useCallback(() => {
    setStep(null);
    // finished or skipped: it is not offered again, the settings can restart it
    void api("/api/profile", { method: "PATCH", json: { tourSeen: true } })
      .then(() => window.dispatchEvent(new Event("neurolearn:refresh")))
      .catch(() => {});
  }, []);
  return (
    <TourContext.Provider value={value}>
      {children}
      {step !== null ? <TourOverlay index={step} setIndex={setStep} onClose={close} /> : null}
    </TourContext.Provider>
  );
}

/**
 * A modal <dialog> over the whole window: the page behind is inert, Escape ends the tour.
 * The highlighted element shows through a gap in the dimmed layer.
 */
function TourOverlay({ index, setIndex, onClose }: { index: number; setIndex: (n: number) => void; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = TOUR_STEPS[index];
  const [found, setFound] = useState<{ index: number; box: Box | null } | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const onPage = samePage(path, step.page);
  const ready = found?.index === index;
  const box = ready ? found.box : null;
  const shown = ready && pos !== null;

  useEffect(() => {
    const d = dialog.current;
    const opener = document.activeElement as HTMLElement | null;
    if (d && !d.open) d.showModal();
    // badge messages would lie across the highlighted element (globals.css)
    document.documentElement.dataset.tourOpen = "1";
    return () => {
      delete document.documentElement.dataset.tourOpen;
      d?.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (!onPage) router.push(step.page);
  }, [onPage, router, step.page]);

  // look for the element of this step, then follow it while the page moves
  useEffect(() => {
    if (!onPage) return;
    let raf = 0;
    let el: HTMLElement | null = null;
    let last = "";
    const started = performance.now();
    const follow = () => {
      if (step.target && !el?.isConnected) {
        el = findTarget(step.target);
        // on phones to the top (below the header), so the card fits underneath
        const phone = window.innerWidth < 640;
        if (el) el.style.scrollMarginTop = "96px";
        el?.scrollIntoView({ block: phone ? "start" : "center", behavior: "instant" });
      }
      const r = el?.getBoundingClientRect();
      if (r || !step.target || performance.now() - started > FIND_MS) {
        const next = r ? { top: r.top - 8, left: r.left - 8, width: r.width + 16, height: r.height + 16 } : null;
        const key = JSON.stringify(next);
        if (key !== last) {
          last = key;
          setFound({ index, box: next });
        }
      }
      raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(raf);
  }, [index, onPage, step.target]);

  useLayoutEffect(() => {
    const c = card.current;
    if (!ready || !c) return;
    const view = { width: window.innerWidth, height: window.innerHeight };
    const size = { width: c.offsetWidth, height: c.offsetHeight };
    setPos(box ? placeCard(box, size, view) : { top: Math.max(12, (view.height - size.height) / 2), left: Math.max(12, (view.width - size.width) / 2) });
  }, [ready, box, index]);

  useEffect(() => {
    // only a visible heading can take the focus
    if (shown) heading.current?.focus({ preventScroll: true });
  }, [shown, index]);

  const last = index === TOUR_STEPS.length - 1;
  const finish = () => {
    onClose();
    router.push("/areas");
  };

  return (
    <dialog
      ref={dialog}
      aria-label={t("tour.label")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
      data-testid="tour"
      data-step={step.key}
    >
      {box ? (
        <div aria-hidden className="pointer-events-none fixed rounded-[18px] outline outline-4 outline-sun transition-[top,left,width,height] duration-200 motion-reduce:transition-none" style={{ ...box, boxShadow: "0 0 0 200vmax rgb(19 46 67 / 0.62)" }} data-testid="tour-spot" />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-ink/60" />
      )}
      <div
        ref={card}
        className={cn("fixed w-[min(26rem,calc(100vw-1.5rem))] rounded-[var(--radius-lg)] border-2 border-line bg-surface p-5 shadow-[var(--shadow-pop)]", !shown && "invisible")}
        style={pos ?? { top: 12, left: 12 }}
      >
        <div className="flex items-start gap-3">
          <Mascot mood={index === 0 ? "wave" : last ? "cheer" : "happy"} size={60} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[0.8125rem] font-semibold text-muted">{t("tour.step", { n: index + 1, total: TOUR_STEPS.length })}</p>
            <h2 ref={heading} tabIndex={-1} className="text-[1.25rem] font-black leading-tight focus:outline-none">
              {t(`tour.steps.${step.key}.title`)}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label={t("tour.skip")} title={t("tour.skip")} className="-mr-2 -mt-2 grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/5 hover:text-ink" data-testid="tour-skip">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-3 text-ink-soft">{t(`tour.steps.${step.key}.text`)}</p>
        {step.key === "flow" ? (
          <ol className="mt-4 grid grid-cols-3 gap-2 text-center">
            {([["upload", Upload, "bg-brand-soft text-brand"], ["topics", CircleCheck, "bg-hint-soft text-hint"], ["practice", Dumbbell, "bg-grape-soft text-grape"]] as const).map(([k, Icon, cls], i) => (
              <li key={k} className="flex flex-col items-center gap-2 rounded-[var(--radius-md)] border-2 border-line p-3">
                <span className={cn("grid size-10 place-items-center rounded-full", cls)}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-[0.8125rem] font-bold leading-tight">
                  {i + 1}. {t(`tour.flow.${k}`)}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          {index > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setIndex(index - 1)} data-testid="tour-back">
              <ArrowLeft aria-hidden />
              {t("tour.back")}
            </Button>
          ) : (
            <span />
          )}
          {last ? (
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={onClose} data-testid="tour-done">
                {t("tour.done")}
              </Button>
              <Button size="sm" onClick={finish} data-testid="tour-create">
                <FolderPlus aria-hidden />
                {t("tour.toAreas")}
              </Button>
            </div>
          ) : (
            <Button onClick={() => setIndex(index + 1)} data-testid="tour-next">
              {t("tour.next")}
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** Offer on "Today" until the tour was taken or declined once. */
export function TourOffer({ onDeclined }: { onDeclined: () => void }) {
  const { t } = useI18n();
  const { start } = useTour();
  const decline = async () => {
    await api("/api/profile", { method: "PATCH", json: { tourSeen: true } }).catch(() => {});
    onDeclined();
  };
  return (
    <Card className="flex flex-wrap items-center gap-4 p-5" data-testid="tour-offer">
      <span className="grid size-11 place-items-center rounded-[12px] bg-grape-soft text-grape">
        <Compass className="size-6" aria-hidden />
      </span>
      <div className="min-w-48 flex-1">
        <h2 className="font-extrabold">{t("tour.offerTitle")}</h2>
        <p className="text-[0.9375rem] text-ink-soft">{t("tour.offerText")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={start} data-testid="tour-start">{t("tour.start")}</Button>
        <Button variant="ghost" onClick={decline} data-testid="tour-decline">{t("tour.later")}</Button>
      </div>
    </Card>
  );
}
