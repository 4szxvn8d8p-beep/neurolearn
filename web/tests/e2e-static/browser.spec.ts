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
