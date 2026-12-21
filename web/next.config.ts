import type { NextConfig } from "next";

/**
 * NEUROLEARN_STATIC=1 builds the browser-only version for GitHub Pages:
 * a static export under BASE_PATH whose /api is served by the service worker
 * (see sw/ and docs/ARCHITECTURE.md "Browser-Version"). Route handlers are
 * left out of that build (pageExtensions), the normal server build is unchanged.
 */
const isStatic = process.env.NEUROLEARN_STATIC === "1";
const basePath = isStatic ? (process.env.NEUROLEARN_BASE_PATH ?? "/neurolearn") : "";

const nextConfig: NextConfig = {
  // separate build folder for the E2E server, so it can run next to `npm run dev`
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // native module + PDF.js (loads its worker at runtime and must not be bundled)
  serverExternalPackages: ["better-sqlite3", "pdfjs-dist"],
  // static export does not support Cache Components / Partial Prefetching yet
  cacheComponents: !isStatic,
  partialPrefetching: !isStatic,
  ...(isStatic
    ? {
        output: "export" as const,
        basePath,
        images: { unoptimized: true },
        // only pages/layouts (.tsx); route handlers (route.ts) run in the service worker
        pageExtensions: ["tsx"],
      }
    : {}),
  env: {
    NEXT_PUBLIC_STATIC: isStatic ? "1" : "0",
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
