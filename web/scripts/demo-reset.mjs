#!/usr/bin/env node
/**
 * Deletes ONLY the separate demo data set (web/data/demo). The demo is seeded
 * again automatically on the next start with "npm run demo".
 */
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("data/demo");
if (path.basename(dir) !== "demo") throw new Error("guard: not the demo directory");
fs.rmSync(dir, { recursive: true, force: true });
console.log("✓ Demo-Daten gelöscht. Starte die Demo neu mit: npm run demo");
