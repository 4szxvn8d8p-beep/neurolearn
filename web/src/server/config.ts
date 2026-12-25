import path from "node:path";

export type AppMode = "normal" | "demo" | "test";

export function config() {
  const mode = (process.env.NEUROLEARN_MODE ?? "normal") as AppMode;
  const defaultDir = mode === "demo" ? "./data/demo" : "./data/app";
  const dataDir = path.resolve(process.env.NEUROLEARN_DATA_DIR ?? defaultDir);
  return {
    mode: (["normal", "demo", "test"].includes(mode) ? mode : "normal") as AppMode,
    dataDir,
    dbFile: path.join(dataDir, "neurolearn.sqlite"),
    uploadDir: path.join(dataDir, "uploads"),
    tmpDir: path.join(dataDir, "tmp"),
    maxUploadBytes: Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024,
    maxPages: Number(process.env.MAX_PAGES ?? 40),
    ai: {
      provider: (["browser", "ollama", "fake"].includes(process.env.AI_PROVIDER ?? "") ? process.env.AI_PROVIDER : "browser") as "browser" | "ollama" | "fake",
      baseUrl: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434",
      model: process.env.OLLAMA_MODEL ?? "qwen3:4b",
      timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 30000),
    },
  };
}

export function isLoopbackUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return ["127.0.0.1", "localhost", "[::1]", "::1"].includes(u.hostname) && (u.protocol === "http:" || u.protocol === "https:");
  } catch {
    return false;
  }
}
