"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getServerState, getState, startHost, stopHost, subscribe, type HostState } from "@/lib/webllm/host";
import { useStatus, type Health } from "@/components/layout/status";

/** Live state of the browser model in this tab (phase, download progress). */
export function useBrowserModel() {
  return useSyncExternalStore(subscribe, getState, getServerState);
}

/** Model state for display: in the hosting tab the local state is fresher than the last server poll. */
export function effectiveModelState(model: Health["model"], local: HostState): { state: Health["model"]["state"]; progress: number } {
  if (model.provider !== "browser") return { state: model.state, progress: model.progress ?? 0 };
  switch (local.phase) {
    case "ready":
      return { state: "online", progress: 1 };
    case "loading":
      return { state: "loading", progress: local.progress };
    case "needs_download":
      return { state: "needs_download", progress: 0 };
    case "unsupported":
      return { state: "unsupported", progress: 0 };
    case "error":
      return { state: "offline", progress: 0 };
    default:
      return { state: model.state, progress: model.progress ?? 0 };
  }
}

/**
 * Starts or stops the browser model host when the chosen provider changes, and
 * refreshes the server status when the local phase changes. Renders nothing.
 */
export function BrowserModelHost() {
  const { health, refresh } = useStatus();
  const provider = health?.model.provider;
  const { phase } = useBrowserModel();
  useEffect(() => {
    if (provider === "browser") startHost();
    else if (provider) void stopHost();
  }, [provider]);
  useEffect(() => {
    if (provider !== "browser" || phase === "off") return;
    // the host reports the new phase with its next poll; then ask the server again
    const id = setTimeout(() => void refresh(), 1200);
    return () => clearTimeout(id);
  }, [phase, provider, refresh]);
  return null;
}
