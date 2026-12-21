import { connection } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError } from "./errors";

type Ctx<P> = { params: Promise<P> };

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]", "::1"];

function hostOnly(h: string | null): string | null {
  if (!h) return null;
  return h.replace(/:\d+$/, "").toLowerCase();
}

function allowedHost(host: string | null): boolean {
  if (!host) return true;
  if (LOOPBACK.includes(host)) return true;
  const extra = (process.env.ALLOWED_HOSTS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return extra.some((p) => (p.startsWith("*.") ? host.endsWith(p.slice(1)) : host === p));
}

/**
 * Write requests must come from the app's own page (Origin host equals Host) and the
 * Host must be loopback or explicitly allowed. Protects against other web pages and
 * DNS rebinding (spec page 11 "Lokale Anfragen").
 */
export function checkRequestOrigin(req: Request): AppError | null {
  const host = hostOnly(req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  if (!allowedHost(host)) return new AppError("forbidden_host", 403);
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return null;
  const origin = req.headers.get("origin");
  if (!origin) return null; // non-browser clients (tests, curl on the same device)
  try {
    const o = new URL(origin);
    if (hostOnly(o.host) !== host) return new AppError("forbidden_origin", 403);
  } catch {
    return new AppError("forbidden_origin", 403);
  }
  return null;
}

export function errorResponse(e: unknown): Response {
  if (e instanceof AppError) {
    return Response.json(
      { code: e.code, messageKey: e.messageKey, retryable: e.retryable, fieldErrors: e.fieldErrors, ...e.extra },
      { status: e.status },
    );
  }
  if (e instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of e.issues) {
      const key = issue.path.join(".") || "_";
      if (!fieldErrors[key]) fieldErrors[key] = issue.message.startsWith("error.") ? issue.message : "error.invalid";
    }
    return Response.json({ code: "validation", messageKey: "error.validation", retryable: false, fieldErrors }, { status: 400 });
  }
  // log only an event and a code, never content
  console.error("[api] unexpected_error", e instanceof Error ? e.name : typeof e);
  return Response.json({ code: "internal", messageKey: "error.internal", retryable: true }, { status: 500 });
}

/** Wraps a route handler: dynamic rendering, origin check, uniform errors. */
export function route<P = Record<string, string>>(fn: (req: Request, params: P) => Promise<Response> | Response) {
  return async (req: Request, ctx: Ctx<P>) => {
    await connection();
    const blocked = checkRequestOrigin(req);
    if (blocked) return errorResponse(blocked);
    try {
      const params = ctx?.params ? await ctx.params : ({} as P);
      return await fn(req, params);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("invalid_json", 400);
  }
  return schema.parse(body);
}
