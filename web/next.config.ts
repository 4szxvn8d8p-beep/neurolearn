import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // separate build folder for the E2E server, so it can run next to `npm run dev`
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // native module + PDF.js (loads its worker at runtime and must not be bundled)
  serverExternalPackages: ["better-sqlite3", "pdfjs-dist"],
  cacheComponents: true,
  partialPrefetching: true,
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
