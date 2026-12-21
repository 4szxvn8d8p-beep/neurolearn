import { de, type Messages } from "./de";
import { en } from "./en";
import { fr } from "./fr";
import { JUNIOR } from "./junior";

export const LOCALES = ["de", "en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const MESSAGES: Record<Locale, Messages> = { de, en, fr };

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : T[K] extends readonly string[] ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;
export type Params = Record<string, string | number | null | undefined>;

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

export function lookup(messages: Messages, key: string): unknown {
  return key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), messages);
}

/** Wording variant: "junior" uses simpler texts for the youngest age band where they exist. */
export type Variant = "standard" | "junior";

/** Translates a key; unknown keys fall back to German, then to the key itself. */
export function translate(locale: Locale, key: string, params?: Params, variant: Variant = "standard"): string {
  let s: unknown = variant === "junior" ? (JUNIOR[locale] as Record<string, string | undefined>)[key] : undefined;
  if (typeof s !== "string") s = lookup(MESSAGES[locale], key);
  if (typeof s !== "string") s = lookup(de, key);
  if (typeof s !== "string") return key;
  // "singular|plural" chosen by params.n (French treats 0 and 1 as singular)
  if ((s as string).includes("|") && params && typeof params.n === "number") {
    const [one, other] = (s as string).split("|");
    s = (locale === "fr" ? params.n < 2 : params.n === 1) ? one : other;
  }
  return params ? (s as string).replace(/\{(\w+)\}/g, (_, p) => (params[p] ?? `{${p}}`).toString()) : (s as string);
}

export const INTL: Record<Locale, string> = { de: "de-CH", en: "en-GB", fr: "fr-CH" };
