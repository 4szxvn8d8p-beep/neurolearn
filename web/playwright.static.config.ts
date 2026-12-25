import { defineConfig, devices } from "@playwright/test";
import { germanUi } from "./tests/e2e/german-ui";

const PORT = 3200;

export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/**/*.spec.ts", "e2e-static/**/*.spec.ts"],
  grepInvert: /area form validates on client and server|T05\/T06|duplicate submission of an answer is rejected by the server|foreign origins cannot write|existing profile without an age band|keyboard: skip link and tabs work/,
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure", locale: "en-US", storageState: germanUi(`http://127.0.0.1:${PORT}`) },
  projects: [{ name: "chromium-static", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `node scripts/serve-static.mjs .next-static-e2e ${PORT} ""`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
