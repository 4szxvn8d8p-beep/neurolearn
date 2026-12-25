import type { NextConfig } from "next";

const isStatic = process.env.NEUROLEARN_STATIC === "1";
const basePath = isStatic ? (process.env.NEUROLEARN_BASE_PATH ?? "/neurolearn") : "";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["better-sqlite3", "pdfjs-dist"],
  cacheComponents: !isStatic,
  partialPrefetching: !isStatic,
  ...(isStatic
    ? {
        output: "export" as const,
        basePath,
        images: { unoptimized: true },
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
