#!/usr/bin/env node
/** Starts the E2E dev server with a fresh, separate data folder (web/data/e2e). */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const dir = path.resolve("data/e2e");
if (path.basename(dir) !== "e2e") throw new Error("guard: not the e2e folder");
fs.rmSync(dir, { recursive: true, force: true });
// real Ollama adapter against a closed local port: exercises the genuine offline path
const env = { ...process.env, NEUROLEARN_MODE: "test", NEUROLEARN_DATA_DIR: dir, AI_PROVIDER: "ollama", OLLAMA_BASE_URL: "http://127.0.0.1:9", NEXT_DIST_DIR: ".next-e2e" };
const child = spawn(process.execPath, ["scripts/next.mjs", "dev", "--port", process.argv[2] ?? "3100"], { stdio: "inherit", env });
child.on("exit", (c) => process.exit(c ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => child.kill(s));
