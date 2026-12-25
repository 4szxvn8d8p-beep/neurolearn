"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { INTL, type Locale } from "@/i18n";
import { pickVoice } from "@/lib/speech";

/** Browsers load their voices late; after this time without one, "no voice" is final. */
const VOICE_WAIT_MS = 2000;

/** voice: null = still looking, false = none on this device */
export function useSpeech(locale: Locale) {
  const [found, setFound] = useState<{ locale: Locale; voice: SpeechSynthesisVoice | false } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const voice = found?.locale === locale ? found.voice : null;

  useEffect(() => {
    const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
    const look = () => {
      const v = synth ? pickVoice(synth.getVoices(), locale) : null;
      if (v) setFound({ locale, voice: v });
      return Boolean(v);
    };
    look();
    synth?.addEventListener("voiceschanged", look);
    const id = setTimeout(() => {
      if (!look()) setFound({ locale, voice: false });
    }, synth ? VOICE_WAIT_MS : 0);
    return () => {
      clearTimeout(id);
      synth?.removeEventListener("voiceschanged", look);
      synth?.cancel();
    };
  }, [locale]);

  const stop = useCallback(() => {
    current.current = null;
    setSpeaking(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!voice) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang || INTL[locale];
      u.rate = 0.95;
      const finish = () => {
        if (current.current === u) {
          current.current = null;
          setSpeaking(false);
        }
      };
      u.onend = finish;
      u.onerror = finish;
      current.current = u;
      setSpeaking(true);
      window.speechSynthesis.speak(u);
    },
    [voice, locale],
  );

  return { voice, speaking, speak, stop };
}
