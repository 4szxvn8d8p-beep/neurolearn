#!/usr/bin/env node
/**
 * Setup: checks Node, creates data folders and .env.local, migrates the
 * databases and checks (without failing) whether Ollama and the model exist.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ok = (m) => console.log(`✓ ${m}`);
const warn = (m) => console.log(`! ${m}`);

const major = Number(process.versions.node.split(".")[0]);
if (major < 24) warn(`Node ${process.versions.node} gefunden – empfohlen ist Node 24.`);
else ok(`Node ${process.versions.node}`);

for (const d of ["data/app/uploads", "data/app/tmp", "data/demo"]) fs.mkdirSync(path.resolve(d), { recursive: true });
ok("Datenordner web/data angelegt (nicht in Git)");

if (!fs.existsSync(".env.local")) {
  fs.copyFileSync(".env.example", ".env.local");
  ok(".env.local aus .env.example erstellt");
} else ok(".env.local vorhanden");

// GitHub Codespaces: allow exactly this codespace's forwarded address (port 3000)
if (process.env.CODESPACES === "true" && process.env.CODESPACE_NAME && process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN) {
  const host = `${process.env.CODESPACE_NAME}-3000.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`;
  const cur = fs.readFileSync(".env.local", "utf8");
  if (!/^ALLOWED_HOSTS=/m.test(cur)) {
    fs.appendFileSync(".env.local", `\n# added by npm run setup (GitHub Codespaces port forwarding)\nALLOWED_HOSTS=${host}\n`);
    ok(`Codespaces erkannt: ${host} erlaubt`);
  } else ok("ALLOWED_HOSTS bereits gesetzt");
}

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);

execFileSync(process.execPath, ["scripts/migrate.mjs"], { stdio: "inherit" });
execFileSync(process.execPath, ["scripts/migrate.mjs", "--demo"], { stdio: "inherit" });

const fixture = path.resolve("../fixtures/Map-Scale.pdf");
if (fs.existsSync(fixture)) ok("Test-PDF fixtures/Map-Scale.pdf gefunden");
else warn("fixtures/Map-Scale.pdf fehlt – die Demo braucht diese Datei.");

const base = (env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
const model = env.OLLAMA_MODEL || "qwen3:4b";
try {
  const res = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(2500) });
  const data = await res.json();
  const names = (data.models ?? []).map((m) => m.name);
  if (names.includes(model) || names.includes(`${model}:latest`)) ok(`Ollama läuft, Modell ${model} vorhanden`);
  else warn(`Ollama läuft, aber ${model} fehlt. Installiere es mit: ollama pull ${model}`);
} catch {
  warn(`Ollama ist nicht erreichbar (${base}). Die App startet trotzdem: Suche, Aufgaben und Lernregeln funktionieren ohne Modell.`);
}
console.log("\nFertig. Starte die App mit: npm run dev  →  http://localhost:3000");
