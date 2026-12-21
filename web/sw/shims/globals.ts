/** Node globals the server code expects (injected by esbuild into the service worker). */
import { Buffer } from "buffer";

declare const __SW_ENV__: string;

/** Defaults of the browser version; the E2E build overrides them (NEUROLEARN_SW_ENV). */
const env: Record<string, string | undefined> = {
  NEUROLEARN_MODE: "normal",
  AI_PROVIDER: "browser",
  ...(JSON.parse(__SW_ENV__) as Record<string, string>),
};

export const process = {
  env,
  cwd: () => "/app",
  versions: {} as Record<string, string>,
  platform: "browser",
};

export { Buffer };
