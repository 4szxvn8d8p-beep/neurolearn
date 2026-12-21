"use client";

import type { ReactNode } from "react";
import { I18nProvider } from "@/i18n/provider";
import { AudienceProvider } from "@/components/layout/audience";
import { ToastProvider } from "@/components/ui/toast";
import { StatusProvider } from "@/components/layout/status";
import { AppShell } from "@/components/layout/app-shell";
import { GameProvider } from "@/components/game/game-provider";
import { BrowserGate } from "@/components/layout/browser-gate";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <BrowserGate>
    <AudienceProvider>
    <I18nProvider>
      <ToastProvider>
        <StatusProvider>
          <GameProvider>
            <AppShell>{children}</AppShell>
          </GameProvider>
        </StatusProvider>
      </ToastProvider>
    </I18nProvider>
    </AudienceProvider>
    </BrowserGate>
  );
}
