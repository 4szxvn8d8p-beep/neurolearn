"use client";

import { use } from "react";
import { usePathname } from "next/navigation";
import { IS_STATIC } from "./base-path";

export const STATIC_PLACEHOLDER = "_";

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

export function useRouteParams<P extends Record<string, string>>(params: Promise<P>): P {
  const fromNext = use(params);
  const pathname = usePathname();
  if (!IS_STATIC) return fromNext;
  return { ...fromNext, ...paramsFromPath<P>(pathname ?? "") };
}
