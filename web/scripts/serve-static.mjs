#!/usr/bin/env node
/**
 * Serves the static export like GitHub Pages does (for local checks of the browser version):
 *   node scripts/serve-static.mjs [dir=.next-static] [port=4100] [base=/neurolearn]
 * dir/index.html for folders, 404.html otherwise, nothing outside the base path.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2] ?? ".next-static");
const port = Number(process.argv[3] ?? 4100);
const base = process.argv[4] ?? "/neurolearn";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain; charset=utf-8", ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ico": "image/x-icon", ".png": "image/png", ".mp3": "audio/mpeg", ".pdf": "application/pdf" };

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    let rel = decodeURIComponent(url.pathname);
    if (rel === base) return res.writeHead(301, { location: base + "/" }).end();
    if (!rel.startsWith(base + "/")) return res.writeHead(404).end("not found");
    rel = rel.slice(base.length);
    let file = path.join(dir, rel);
    if (!file.startsWith(dir)) return res.writeHead(400).end();
    // like GitHub Pages: exact file, then .html, then folder index
    const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile();
    if (!isFile(file) && isFile(file.replace(/\/$/, "") + ".html")) file = file.replace(/\/$/, "") + ".html";
    else if (!isFile(file) && isFile(path.join(file, "index.html"))) file = path.join(file, "index.html");
    let status = 200;
    if (!fs.existsSync(file)) {
      file = path.join(dir, "404.html");
      status = 404;
    }
    res.writeHead(status, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, "127.0.0.1", () => console.log(`static: http://127.0.0.1:${port}${base}/`));
