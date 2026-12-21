"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import type { SessionView } from "@/types/api";

type Opts = { kind?: "now" | "review"; format?: string; variant?: string; previousId?: string };

/** Starts a session on the server and opens it. */
export function useStartSession() {
  const router = useRouter();
  const toast = useToast();
  const { tk } = useI18n();
  const [busy, setBusy] = useState(false);
  const start = async (topicId: string, opts: Opts = {}) => {
    setBusy(true);
    try {
      const view = await api<SessionView>(`/api/topics/${topicId}/sessions`, { json: { kind: "now", ...opts } });
      router.push(`/learn/${view.session.id}`);
    } catch (e) {
      toast(tk(e instanceof ApiError ? e.messageKey : "error.generic"), "error");
      setBusy(false);
    }
  };
  return { start, busy };
}
