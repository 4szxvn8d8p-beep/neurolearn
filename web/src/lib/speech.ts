import type { Locale } from "@/i18n";

export function pickVoice<V extends Pick<SpeechSynthesisVoice, "lang" | "localService" | "default">>(voices: readonly V[], locale: Locale): V | null {
  const norm = (l: string) => l.toLowerCase().replace("_", "-");
  const local = voices.filter((v) => v.localService && norm(v.lang).split("-")[0] === locale);
  const home = locale === "en" ? "en-us" : `${locale}-${locale}`;
  return local.find((v) => norm(v.lang) === home) ?? local.find((v) => v.default) ?? local[0] ?? null;
}
