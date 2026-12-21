"use client";

import { use } from "react";
import { usePathname } from "next/navigation";
import { IS_STATIC } from "./base-path";

/**
 * Placeholder id for the static export: dynamic pages are exported once as
 * /areas/_/ etc., and the service worker serves that shell for every real id.
 */
export const STATIC_PLACEHOLDER = "_";

/** Positions of dynamic segments per route, e.g. /areas/[id]/documents/[docId]. */
const PATTERNS: { re: RegExp; keys: string[] }[] = [
  { re: /\/areas\/([^/]+)\/documents\/([^/]+)\/?$/, keys: ["id", "docId"] },
  { re: /\/areas\/([^/]+)\/?$/, keys: ["id"] },
  { re: /\/learn\/([^/]+)\/?$/, keys: ["sessionId"] },
];

export function paramsFromPath<P extends Record<string, string>>(pathname: string): Partial<P> {
  for (const { re, keys } of PATTERNS) {
    const m = pathname.match(re);
    if (m) return Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) as Partial<P>;
  }
  return {};
}

/**
 * Route params of a dynamic page. On the server build they come from Next; in the
 * static export the page was rendered with the placeholder, so the real ids are
 * read from the address bar.
 */
export function useRouteParams<P extends Record<string, string>>(params: Promise<P>): P {
  const fromNext = use(params);
  const pathname = usePathname();
  if (!IS_STATIC) return fromNext;
  return { ...fromNext, ...paramsFromPath<P>(pathname ?? "") };
}
