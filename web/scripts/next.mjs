#!/usr/bin/env node
/**
 * Cross-platform launcher for Next.js: disables telemetry, binds to 127.0.0.1
 * and optionally selects the separate demo data set.
 *   node scripts/next.mjs dev|start|build [--demo] [--port 3000]
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const cmd = args[0] ?? "dev";
const demo = args.includes("--demo");
const portIdx = args.indexOf("--port");
const port = portIdx >= 0 ? args[portIdx + 1] : process.env.PORT ?? "3000";

const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
if (demo) env.NEUROLEARN_MODE = "demo";

const nextBin = path.join(path.dirname(require.resolve("next/package.json")), "dist/bin/next");
const nextArgs = cmd === "build" ? ["build"] : [cmd, "--hostname", process.env.HOST ?? "127.0.0.1", "--port", port];
const child = spawn(process.execPath, [nextBin, ...nextArgs], { stdio: "inherit", env });
child.on("exit", (code) => process.exit(code ?? 0));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
