import { reportSaveState } from "./browser-storage";

/** Browser-side JSON client for the local API. Errors carry code, messageKey and field errors. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public messageKey: string,
    public fieldErrors?: Record<string, string>,
    public extra: Record<string, unknown> = {},
    public retryable = false,
  ) {
    super(code);
  }
}

export async function api<T>(url: string, init: { method?: string; json?: unknown; body?: BodyInit; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method ?? (init.json !== undefined || init.body ? "POST" : "GET"),
      headers: init.json !== undefined ? { "content-type": "application/json" } : undefined,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
      signal: init.signal,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "network", "error.network", undefined, {}, true);
  }
  reportSaveState(res.headers.get("x-neurolearn-unsaved"));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const { code = "generic", messageKey = "error.generic", fieldErrors, retryable = false, ...extra } = data as Record<string, unknown>;
    throw new ApiError(res.status, String(code), String(messageKey), fieldErrors as Record<string, string> | undefined, extra, Boolean(retryable));
  }
  return data as T;
}

/** Upload with progress (XMLHttpRequest supports upload progress events). */
export function uploadWithProgress<T>(url: string, form: FormData, onProgress: (p: number) => void): Promise<{ status: number; data: T }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      reportSaveState(xhr.getResponseHeader("x-neurolearn-unsaved"));
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve({ status: xhr.status, data: data as T });
      else {
        const { code = "generic", messageKey = "error.generic", fieldErrors, retryable = false, ...extra } = data;
        reject(new ApiError(xhr.status, String(code), String(messageKey), fieldErrors as Record<string, string> | undefined, extra, Boolean(retryable)));
      }
    };
    xhr.onerror = () => reject(new ApiError(0, "network", "error.network", undefined, {}, true));
    xhr.send(form);
  });
}
