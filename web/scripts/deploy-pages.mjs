#!/usr/bin/env node
/**
 * Publishes the browser version to GitHub Pages:
 *   1. builds it (scripts/build-pages.mjs → .next-static)
 *   2. commits the files as a single commit to the branch "gh-pages"
 *      (deploy-only branch, replaced on every deploy; source code stays on its own branches)
 *   3. pushes it to the "origin" remote
 * In the repo settings, Pages must serve "gh-pages" / root (done once).
 *   npm run deploy:pages [-- --skip-build]
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const web = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const outDir = path.join(web, ".next-static");

if (!process.argv.includes("--skip-build")) {
  const r = spawnSync(process.execPath, ["scripts/build-pages.mjs"], { cwd: web, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
if (!fs.existsSync(path.join(outDir, "sw.js"))) {
  console.error("No build found in .next-static");
  process.exit(1);
}

const git = (args, cwd = web) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const remote = git(["remote", "get-url", "origin"]);
const source = git(["rev-parse", "--short", "HEAD"]);
const author = git(["config", "user.name"]);
const email = git(["config", "user.email"]);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "neurolearn-pages-"));
try {
  fs.cpSync(outDir, tmp, { recursive: true });
  git(["init", "-q", "-b", "gh-pages"], tmp);
  git(["add", "-A"], tmp);
  git(["-c", `user.name=${author}`, "-c", `user.email=${email}`, "commit", "-q", "-m", `Browser-Version aus ${source}`], tmp);
  execFileSync("git", ["push", "--force", remote, "gh-pages:gh-pages"], { cwd: tmp, stdio: "inherit" });
  console.log(`published ${source} to gh-pages`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
