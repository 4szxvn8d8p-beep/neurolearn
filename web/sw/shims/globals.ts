import { Buffer } from "buffer";

declare const __SW_ENV__: string;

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
