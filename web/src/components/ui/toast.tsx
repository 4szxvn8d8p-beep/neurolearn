"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";

type Toast = { id: number; tone: "success" | "error"; text: string };
const ToastCtx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});

/** Success and error messages announced via an aria-live region. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "success") => {
    const id = Date.now() + Math.random();
    // one message at a time, so it does not cover the page
    setItems([{ id, tone, text }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6">
        {items.map((t) => (
          <div key={t.id} className="flex max-w-md items-center gap-2.5 rounded-full bg-ink px-4 py-2.5 text-[0.9375rem] font-medium text-white shadow-[var(--shadow-pop)] animate-fade-up">
            {t.tone === "success" ? <CircleCheck className="size-5 text-[#7fd6bf]" aria-hidden /> : <CircleAlert className="size-5 text-[#ffb4ab]" aria-hidden />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
