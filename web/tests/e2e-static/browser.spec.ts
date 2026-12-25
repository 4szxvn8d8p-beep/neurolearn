import { expect, test, type Page } from "@playwright/test";
import { setupArea } from "../e2e/helpers";

/**
 * Browser version only (static export + service worker, `npm run test:e2e:static`).
 * The server checks of the normal suite that call the API directly (page.request)
 * are repeated here with fetch() from the page, because only the page's own
 * requests reach the service worker.
 */
test.describe.configure({ mode: "serial" });

async function api(page: Page, path: string, init?: { method?: string; body?: unknown }) {
  return page.evaluate(
    async ({ path, init }) => {
      const r = await fetch(path, {
        method: init?.method ?? "GET",
        headers: init?.body !== undefined ? { "content-type": "application/json" } : undefined,
        body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
      let json: unknown = null;
      try {
        json = await r.json();
      } catch {
        /* no body */
      }
      return { status: r.status, json: json as Record<string, unknown> };
    },
    { path, init },
  );
}

test("server validation runs in the service worker", async ({ page }) => {
  await page.goto("/areas");
  await expect(page.getByTestId("create-area").first()).toBeVisible();
  const res = await api(page, "/api/areas", { method: "POST", body: { title: "   ", kind: "exam" } });
  expect(res.status).toBe(400);
  expect((res.json.fieldErrors as Record<string, string>).title).toBe("error.title_required");
});

test("data stays after reload and deep links open the right area", async ({ page }) => {
  await setupArea(page, "Bleibt gespeichert");
  const areaUrl = page.url();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Bleibt gespeichert");
  // a fresh tab on the deep link (served from the "_" shell by the service worker)
  const second = await page.context().newPage();
  await second.goto(areaUrl);
  await expect(second.getByRole("heading", { level: 1 })).toContainText("Bleibt gespeichert");
  await second.getByRole("tab", { name: /Material/ }).click();
  await expect(second.getByText("Bereit").first()).toBeVisible();
  await second.close();
});

test("keyboard: skip link works once the app is ready", async ({ page }) => {
  await page.goto("/areas");
  await expect(page.getByTestId("create-area").first()).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByText("Zum Inhalt springen")).toBeFocused();
});

test("uploaded PDF can be opened from the browser storage", async ({ page }) => {
  await setupArea(page, "PDF öffnen");
  const docs = (await api(page, page.url().replace(/.*\/areas\//, "/api/areas/"))).json.documents as { id: string }[];
  const res = await api(page, `/api/documents/${docs[0].id}/file`);
  expect(res.status).toBe(200);
});

test("duplicate submission of an answer is rejected", async ({ page }) => {
  await setupArea(page, "Doppelt");
  await page.getByTestId("topic-card").filter({ hasText: "25 000" }).getByTestId("start-topic").click();
  await page.waitForURL(/\/learn\//);
  const sessionId = page.url().split("/learn/")[1];
  const view = (await api(page, `/api/sessions/${sessionId}`)).json as { questions: { id: string; options: { id: string }[] }[] };
  const q = view.questions[0];
  const body = { requestId: "r-1", questionId: q.id, answer: { optionId: q.options[0].id }, elapsedMs: 1000 };
  expect((await api(page, "/api/attempts", { method: "POST", body })).status).toBe(200);
  expect((await api(page, "/api/attempts", { method: "POST", body })).status).toBe(200);
  const other = await api(page, "/api/attempts", { method: "POST", body: { ...body, requestId: "r-2", answer: { optionId: q.options[1].id } } });
  expect(other.status).toBe(409);
});

test("forced reload starts the app instead of waiting forever", async ({ page }) => {
  await page.goto("/areas");
  await expect(page.getByTestId("create-area").first()).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.reload", { ignoreCache: true });
  await expect(page.getByTestId("create-area").first()).toBeVisible();
});

test("a failed save is shown and made up for later", async ({ page }) => {
  await page.goto("/areas");
  await expect(page.getByTestId("create-area").first()).toBeVisible();
  const [worker] = page.context().serviceWorkers();
  await worker.evaluate(() => {
    const p = IDBObjectStore.prototype as unknown as { put: unknown; realPut?: unknown };
    p.realPut = p.put;
    p.put = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await setupAreaOnly(page, "Zuerst nicht gespeichert");
  await expect(page.getByTestId("save-warning")).toBeVisible();
  await worker.evaluate(() => {
    const p = IDBObjectStore.prototype as unknown as { put: unknown; realPut?: unknown };
    p.put = p.realPut;
  });
  await page.goto("/areas");
  await expect(page.getByText("Zuerst nicht gespeichert")).toBeVisible();
  await expect(page.getByTestId("save-warning")).toHaveCount(0);
  const stored = await worker.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open("neurolearn", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const r = open.result.transaction("files").objectStore("files").count();
          r.onsuccess = () => resolve(r.result);
        };
      }),
  );
  expect(stored).toBeGreaterThan(0);
});

test("backup: download, delete everything, restore; a foreign file changes nothing", async ({ page }) => {
  await setupArea(page, "Gesichert");
  await page.goto("/settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("backup-save").click()]);
  expect(download.suggestedFilename()).toMatch(/^neurolearn-\d{4}-\d\d-\d\d\.neurolearn$/);
  const file = await download.path();
  await page.goto("/profile");
  await page.getByTestId("reset-open").click();
  await page.getByTestId("reset-confirm").click();
  await page.waitForTimeout(500);
  expect(((await api(page, "/api/areas")).json.areas as unknown[]).length).toBe(0);

  await page.goto("/settings");
  page.on("dialog", (d) => void d.accept());
  await page.getByTestId("backup-file").setInputFiles({ name: "x.neurolearn", mimeType: "application/octet-stream", buffer: Buffer.from("not a backup") });
  await expect(page.getByText(/keine vollständige NeuroLearn-Sicherung/)).toBeVisible();
  await Promise.all([page.waitForEvent("load"), page.getByTestId("backup-file").setInputFiles(file)]);
  await page.goto("/areas");
  await page.getByText("Gesichert").first().click();
  await expect(page.getByText("Bereit").first()).toBeVisible();
  const docs = (await api(page, page.url().split("?")[0].replace(/.*\/areas\//, "/api/areas/"))).json.documents as { id: string }[];
  expect((await api(page, `/api/documents/${docs[0].id}/file`)).status).toBe(200);
});

async function setupAreaOnly(page: Page, title: string) {
  await page.getByTestId("create-area").first().click();
  await page.getByLabel("Titel").fill(title);
  await page.getByRole("dialog").getByRole("button", { name: "Lernbereich erstellen" }).click();
  await page.waitForURL(/\/areas\/[0-9a-f-]{36}/);
}
