#!/usr/bin/env node
/**
 * Builds the browser version (static export + service worker).
 *   node scripts/build-pages.mjs          → .next-static, base path /neurolearn (GitHub Pages)
 *   node scripts/build-pages.mjs --e2e    → .next-static-e2e, no base path, offline test setup
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const e2e = process.argv.includes("--e2e");
const outDir = e2e ? ".next-static-e2e" : ".next-static";
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: "1",
  NEUROLEARN_STATIC: "1",
  NEUROLEARN_BASE_PATH: e2e ? "" : (process.env.NEUROLEARN_BASE_PATH ?? "/neurolearn"),
  NEXT_DIST_DIR: outDir,
  // same offline model setup as the E2E dev server (scripts/e2e-server.mjs)
  NEUROLEARN_SW_ENV: e2e ? JSON.stringify({ NEUROLEARN_MODE: "test", AI_PROVIDER: "ollama", OLLAMA_BASE_URL: "http://127.0.0.1:9" }) : "{}",
};

fs.rmSync(outDir, { recursive: true, force: true });
const nextBin = path.join(path.dirname(require.resolve("next/package.json")), "dist/bin/next");
const run = (args) => {
  const r = spawnSync(process.execPath, args, { stdio: "inherit", env });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run([nextBin, "build"]);
run(["scripts/build-sw.mjs", outDir]);
// GitHub Pages: serve files as they are (no Jekyll, keeps _next/)
fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
console.log(`browser version ready in ${outDir}`);
