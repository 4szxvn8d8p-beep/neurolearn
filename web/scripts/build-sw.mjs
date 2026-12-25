#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.resolve(root, process.argv[2] ?? ".next-static");

const apiDir = path.join(root, "src/app/api");
const routes = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === "route.ts") routes.push(path.relative(path.join(root, "src/app"), dir).split(path.sep));
  }
})(apiDir);
routes.sort((a, b) => a.filter((s) => s.startsWith("[")).length - b.filter((s) => s.startsWith("[")).length || b.length - a.length);
const lines = [];
const entries = [];
routes.forEach((segs, i) => {
  lines.push(`import * as r${i} from "@/app/${segs.join("/")}/route";`);
  const keys = [];
  const re = segs.map((s) => (s.startsWith("[") ? (keys.push(s.slice(1, -1)), "([^/]+)") : s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("\\/");
  entries.push(`  { re: /^\\/${re}$/, keys: ${JSON.stringify(keys)}, mod: r${i} as Record<string, unknown> },`);
});
lines.push("", "export const ROUTES: { re: RegExp; keys: string[]; mod: Record<string, unknown> }[] = [", ...entries, "];", "");
fs.writeFileSync(path.join(root, "sw/routes.generated.ts"), lines.join("\n"));

const migDir = path.join(root, "drizzle/migrations");
const migrations = {};
for (const f of fs.readdirSync(migDir)) if (f.endsWith(".sql")) migrations[f] = fs.readFileSync(path.join(migDir, f), "utf8");
migrations["meta/_journal.json"] = fs.readFileSync(path.join(migDir, "meta/_journal.json"), "utf8");
fs.writeFileSync(
  path.join(root, "sw/migrations.generated.ts"),
  `export const MIGRATIONS: Record<string, string> = ${JSON.stringify(migrations, null, 1)};\n`,
);

const shim = (f) => path.join(root, "sw/shims", f);
fs.mkdirSync(outDir, { recursive: true });
await build({
  entryPoints: [path.join(root, "sw/entry.ts")],
  outfile: path.join(outDir, "sw.js"),
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  minify: true,
  sourcemap: false,
  legalComments: "external",
  tsconfig: path.join(root, "tsconfig.json"),
  inject: [shim("globals.ts")],
  define: { "import.meta.url": "self.location.href", __SW_ENV__: JSON.stringify(process.env.NEUROLEARN_SW_ENV || "{}") },
  alias: {
    "better-sqlite3": shim("better-sqlite3.ts"),
    "node:fs": shim("fs.ts"),
    fs: shim("fs.ts"),
    "node:path": shim("path.ts"),
    path: shim("path.ts"),
    "node:crypto": shim("crypto.ts"),
    crypto: shim("crypto.ts"),
    "next/server": shim("next-server.ts"),
  },
  logLevel: "warning",
}).catch(() => process.exit(1));
fs.copyFileSync(path.join(root, "node_modules/@sqlite.org/sqlite-wasm/dist/sqlite3.wasm"), path.join(outDir, "sqlite3.wasm"));
const kb = Math.round(fs.statSync(path.join(outDir, "sw.js")).size / 1024);
console.log(`service worker: ${path.relative(root, path.join(outDir, "sw.js"))} (${kb} KB, ${routes.length} routes)`);
