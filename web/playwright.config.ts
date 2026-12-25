import { defineConfig, devices } from "@playwright/test";
import { germanUi } from "./tests/e2e/german-ui";

/**
 * E2E tests run against their own dev server: port 3100, data folder
 * data/e2e (deleted before every run), build folder .next-e2e and the
 * deterministic offline test model. Real user data is never touched.
 */
const PORT = 3100;

// the app starts in English; the German suite chooses German first, us.spec.ts tests the default
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "retain-on-failure", locale: "en-US", storageState: germanUi(`http://127.0.0.1:${PORT}`) },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `node scripts/e2e-server.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
