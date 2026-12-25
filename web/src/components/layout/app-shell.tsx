"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { CalendarCheck, FolderOpen, Settings, UserRound } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { LanguageSwitch } from "./language-switch";
import { useStatus } from "./status";
import { DemoBar } from "./demo-bar";
import { SaveWarning } from "./save-warning";
import { ModelPill } from "./model-pill";
import { GameChip, CelebrationLayer } from "@/components/game/game-ui";
import { useGame } from "@/components/game/game-provider";
import { MascotHelper } from "@/components/mascot/mascot-helper";
import { Mascot } from "@/components/mascot/mascot";
import { Backdrop, HeaderWave } from "./backdrop";
import { TourProvider } from "@/components/tour/tour";
import { BrowserModelHost } from "@/components/ai/browser-model";

const NAV = [
  { href: "/", key: "nav.today", icon: CalendarCheck, match: (p: string) => p === "/" || p.startsWith("/learn") },
  { href: "/areas", key: "nav.areas", icon: FolderOpen, match: (p: string) => p.startsWith("/areas") },
  { href: "/profile", key: "nav.profile", icon: UserRound, match: (p: string) => p.startsWith("/profile") },
] as const;

function TopNav({ path }: { path: string }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t("nav.main")} className="hidden flex-1 items-center gap-1 md:flex">
      {NAV.map((n) => {
        const active = n.match(path);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn("rounded-full px-4 py-2 text-[0.9375rem] font-bold transition-colors", active ? "bg-white text-ink shadow-sm" : "text-white/75 hover:bg-white/10 hover:text-white")}
          >
            {t(n.key)}
          </Link>
        );
      })}
    </nav>
  );
}

function BottomNav({ path }: { path: string }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {NAV.map((n) => {
          const active = n.match(path);
          const Icon = n.icon;
          return (
            <li key={n.href}>
              <Link href={n.href} aria-current={active ? "page" : undefined} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[0.75rem] font-bold", active ? "text-brand" : "text-muted")}>
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-brand-soft")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                {t(n.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** usePathname is request data: it must sit inside <Suspense> under Cache Components. */
function WithPath({ render }: { render: (path: string) => ReactNode }) {
  return <Suspense fallback={render("")}>{<PathReader render={render} />}</Suspense>;
}
function PathReader({ render }: { render: (path: string) => ReactNode }) {
  return <>{render(usePathname())}</>;
}

/** Points can change on any page (upload, topics, finished units): refresh on navigation. */
function GameRouteSync({ path }: { path: string }) {
  const { refresh } = useGame();
  useEffect(() => {
    if (path) void refresh();
  }, [path, refresh]);
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <TourProvider>
      <Shell>{children}</Shell>
    </TourProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { health } = useStatus();
  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <Backdrop />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-ink">
        {t("app.skip")}
      </a>
      {health?.mode === "demo" ? <DemoBar /> : null}
      <header className="sticky top-0 z-40 bg-ink text-white">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="mr-2 flex items-center gap-2 rounded-md text-[1.2rem] font-extrabold tracking-tight sm:text-[1.3rem]">
            <span className="grid size-10 place-items-center rounded-full bg-sun">
              <Mascot size={30} animated={false} />
            </span>
            {t("app.name")}
          </Link>
          <WithPath render={(path) => <TopNav path={path} />} />
          <div className="ml-auto flex items-center gap-1.5">
            <GameChip />
            <ModelPill />
            <div className="hidden sm:block">
              <LanguageSwitch />
            </div>
            <Link href="/settings" data-tour="settings" aria-label={t("nav.settings")} className="grid size-9 place-items-center rounded-[10px] text-white/70 hover:bg-white/10 hover:text-white">
              <Settings className="size-5" aria-hidden />
            </Link>
          </div>
        </div>
        <HeaderWave />
      </header>
      <SaveWarning />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1240px] flex-1 px-4 pb-36 pt-8 focus:outline-none sm:px-6 sm:pt-10 md:pb-28">
        {children}
      </main>
      <WithPath
        render={(path) => (
          <>
            <BottomNav path={path} />
            <MascotHelper path={path} />
            <GameRouteSync path={path} />
          </>
        )}
      />
      <CelebrationLayer />
      <BrowserModelHost />
    </div>
  );
}
