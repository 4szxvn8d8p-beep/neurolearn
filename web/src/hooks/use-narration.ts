"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useNarration(src: string, blocked: boolean) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const a = new Audio();
    a.preload = "auto";
    const on: Array<[keyof HTMLMediaElementEventMap, () => void]> = [
      ["loadedmetadata", () => setDuration(a.duration)],
      ["play", () => { setPlaying(true); setEnded(false); }],
      ["pause", () => setPlaying(false)],
      ["ended", () => { setPlaying(false); setEnded(true); }],
      ["seeked", () => setTime(a.currentTime)],
      ["error", () => { setPlaying(false); setFailed(true); }],
    ];
    for (const [k, f] of on) a.addEventListener(k, f);
    a.src = src;
    ref.current = a;
    return () => {
      for (const [k, f] of on) a.removeEventListener(k, f);
      a.pause();
      a.removeAttribute("src");
      ref.current = null;
    };
  }, [src]);

  useEffect(() => {
    if (!playing) return;
    let id = 0;
    const tick = () => {
      if (ref.current) setTime(ref.current.currentTime);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing]);

  useEffect(() => {
    if (blocked) ref.current?.pause();
  }, [blocked]);

  const play = useCallback(() => {
    void ref.current?.play().catch(() => {});
  }, []);
  const toggle = useCallback(() => {
    if (ref.current?.paused) play();
    else ref.current?.pause();
  }, [play]);
  const seek = useCallback((s: number) => {
    if (!ref.current) return;
    ref.current.currentTime = s;
    setTime(s);
    setEnded(false);
  }, []);
  const restart = useCallback(() => {
    seek(0);
    play();
  }, [seek, play]);
  const retry = useCallback(() => {
    setFailed(false);
    ref.current?.load();
  }, []);

  return { playing, time, duration, ended, failed, toggle, seek, restart, retry };
}
