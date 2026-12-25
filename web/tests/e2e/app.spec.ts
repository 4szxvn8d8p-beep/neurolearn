import { expect, test } from "@playwright/test";
import { noHorizontalOverflow, setupArea } from "./helpers";

test.describe.configure({ mode: "serial" });

test("first start shows onboarding; 'later' leads to Today with one primary action", async ({ page }) => {
  await page.goto("/");
  await page.waitForURL("**/welcome");
  // the age band comes first; it is required to go on
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("In welche Schule gehst du?");
  await page.getByTestId("age-next").click();
  await expect(page.getByText("Wähle zuerst deine Schulstufe.")).toBeVisible();
  await page.getByTestId("age-middle").click();
  await page.getByTestId("age-next").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("NeuroLearn");
  await expect(page.getByTestId("age-chip")).toHaveText("Schulstufe: Middle School");
  await page.getByTestId("later").click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByTestId("primary-action")).toHaveText(/Lernbereich erstellen/);
  await expect(page.getByText("Modell offline")).toBeVisible();
});

test("language switch keeps typed input and the selected area context (spec page 7)", async ({ page }) => {
  await setupArea(page, "Sprachtest");
  await page.locator("#coach-input").fill("Was bedeuten 4 cm?");
  await page.getByRole("button", { name: "English" }).first().click();
  await expect(page.getByRole("heading", { name: "Your coach" })).toBeVisible();
  await expect(page.locator("#coach-input")).toHaveValue("Was bedeuten 4 cm?");
  await page.getByRole("button", { name: "Français" }).first().click();
  await expect(page.locator("#coach-input")).toHaveValue("Was bedeuten 4 cm?");
  await expect(page.getByRole("tab", { name: /Matériel|Supports|Documents/ })).toBeVisible();
  await page.getByRole("button", { name: "Deutsch" }).first().click();
  await expect(page.getByRole("heading", { name: "Dein Coach" })).toBeVisible();
});

test("area form validates on client and server", async ({ page }) => {
  await page.goto("/areas");
  await page.getByTestId("create-area").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Lernbereich erstellen" }).click();
  await expect(page.getByText("Bitte gib einen Titel ein.")).toBeVisible();
  const res = await page.request.post("/api/areas", { data: { title: "   ", kind: "exam" }, headers: { origin: "http://127.0.0.1:3100" } });
  expect(res.status()).toBe(400);
  expect((await res.json()).fieldErrors.title).toBe("error.title_required");
});

test("rejects non-PDF uploads with a clear message", async ({ page }) => {
  await setupArea(page, "Uploadtest");
  await page.getByRole("tab", { name: /Material/ }).click();
  await page.locator("#pdf-input").setInputFiles({ name: "notiz.txt", mimeType: "text/plain", buffer: Buffer.from("hallo") });
  await expect(page.getByRole("alert").filter({ hasText: "PDF" })).toBeVisible();
});

test("T02: coach answers 4 cm with verified source; source opens with highlight", async ({ page }) => {
  await setupArea(page, "Coachtest");
  await page.locator("#coach-input").fill("Was bedeuten 4 cm auf der Wanderkarte?");
  await page.keyboard.press("Enter");
  const reply = page.getByTestId("coach-reply").last();
  await expect(reply.getByTestId("coach-result")).toContainText("1 000 m");
  await expect(reply).toContainText("PDF-Seite 1");
  await reply.getByTestId("open-source").first().click();
  await page.waitForURL(/documents\//);
  await expect(page.locator("mark#evidence")).toContainText("250 Metern");
});

test("coach says when sources do not support an answer", async ({ page }) => {
  await setupArea(page, "Fehlende Quelle");
  await page.locator("#coach-input").fill("Wer hat die Photosynthese entdeckt?");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("coach-reply").last()).toHaveAttribute("data-status", "missing");
});

test("T05/T06: confident error leads to contrast; review can be rescheduled", async ({ page }) => {
  await setupArea(page, "Lernrunde");
  await page.getByTestId("topic-card").filter({ hasText: "25 000" }).getByTestId("start-topic").click();
  await page.waitForURL(/\/learn\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wie weit sind 4 cm in der Natur?");
  // no solution key in the session payload before answering
  const sessionId = page.url().split("/learn/")[1];
  const view = await (await page.request.get(`/api/sessions/${sessionId}`)).json();
  expect(JSON.stringify(view.questions[0])).not.toContain('"expected"');

  await page.locator('label:has-text("100 m") input[name^="q-"]').check();
  await page.getByText("sehr sicher").click();
  await page.getByTestId("submit-answer").click();
  await expect(page.getByTestId("feedback")).toHaveAttribute("data-correct", "false");
  await expect(page.getByTestId("feedback")).toContainText("25 statt 250");

  for (let i = 0; i < 4; i++) {
    await page.getByTestId("next-question").click();
    const radios = page.locator('input[type=radio][name^="q-"]');
    if (await radios.count()) await radios.first().check();
    const num = page.locator('input[id^="num-"]');
    if (await num.count()) await num.fill("1");
    const sels = page.locator('select[id^="m-"]');
    for (let k = 0; k < (await sels.count()); k++) await sels.nth(k).selectOption({ index: 1 });
    await page.getByTestId("submit-answer").click();
    await expect(page.getByTestId("feedback")).toBeVisible();
  }
  await page.getByTestId("next-question").click();
  await expect(page.getByTestId("summary")).toHaveAttribute("data-action", "contrast");
  await expect(page.getByTestId("reason")).toContainText("«100 m»");
  await expect(page.getByTestId("contrast")).toContainText("1 000 m");

  await page.getByTestId("move-review").click();
  const d = new Date(Date.now() + 3 * 24 * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  await page.locator("#review-date").fill(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T09:30`);
  await page.getByTestId("save-review-date").click();
  await expect(page.getByTestId("next-review")).toContainText("09:30");

  await page.goto("/");
  // other test areas still have unstarted topics (higher priority); the recommendation shows the adaptive step
  await expect(page.getByText("Rechenwege vergleichen und ähnliche Aufgabe lösen").first()).toBeVisible();
});

test("duplicate submission of an answer is rejected by the server", async ({ page }) => {
  await setupArea(page, "Doppelt");
  await page.getByTestId("topic-card").filter({ hasText: "25 000" }).getByTestId("start-topic").click();
  await page.waitForURL(/\/learn\//);
  const sessionId = page.url().split("/learn/")[1];
  const view = await (await page.request.get(`/api/sessions/${sessionId}`)).json();
  const q = view.questions[0];
  const headers = { origin: "http://127.0.0.1:3100" };
  const body = { requestId: "r-1", questionId: q.id, answer: { optionId: q.options[0].id }, elapsedMs: 1000 };
  expect((await page.request.post("/api/attempts", { data: body, headers })).status()).toBe(200);
  expect((await page.request.post("/api/attempts", { data: body, headers })).status()).toBe(200);
  const other = await page.request.post("/api/attempts", { data: { ...body, requestId: "r-2", answer: { optionId: q.options[1].id } }, headers });
  expect(other.status()).toBe(409);
});

test("foreign origins cannot write", async ({ page }) => {
  const res = await page.request.post("/api/areas", { data: { title: "x", kind: "exam" }, headers: { origin: "http://evil.example" } });
  expect(res.status()).toBe(403);
});

test("responsive: no horizontal overflow at 390 px, bottom navigation works", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const url of ["/", "/areas", "/profile", "/settings", "/profile/test"]) {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    await noHorizontalOverflow(page);
  }
  await page.goto("/");
  await page.getByRole("navigation").last().getByRole("link", { name: "Lernbereiche" }).click();
  await expect(page).toHaveURL(/\/areas$/);
});

test("keyboard: skip link and tabs work without a mouse", async ({ page }) => {
  await page.goto("/areas");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Zum Inhalt springen")).toBeFocused();
  await setupArea(page, "Tastatur");
  const tab = page.getByRole("tab", { name: /Material/ });
  await tab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Themen/ })).toBeFocused();
  await expect(page.getByRole("tab", { name: /Themen/ })).toHaveAttribute("aria-selected", "true");
});

test("Neo helps on every page; game progress is shown and grows after a unit", async ({ page }) => {
  await page.goto("/welcome");
  await page.getByTestId("age-middle").click();
  await page.getByTestId("age-next").click();
  await page.getByTestId("later").click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByTestId("game-chip")).toBeVisible();
  await expect(page.getByRole("region", { name: "Dein Fortschritt" })).toContainText("Diese Woche");
  await expect(page.getByRole("region", { name: "Dein Fortschritt" })).toContainText("Pausen sind erlaubt");

  // Neo opens only on request as a chat: a tip for this page first, then answers; Escape closes
  const neo = page.getByTestId("mascot-button");
  await expect(neo).toHaveAccessibleName("Mit Neo chatten");
  await neo.click();
  const bubble = page.getByRole("dialog", { name: "Chat mit Neo" });
  await expect(bubble.getByTestId("neo-tip")).toContainText("nächster Schritt");
  await page.getByRole("button", { name: "Noch ein Tipp" }).click();
  await expect(bubble.getByTestId("neo-tip")).toContainText("Wochenziel");
  // small talk works without a model (e2e runs with Ollama offline)
  await page.getByTestId("neo-input").fill("Hallo Neo");
  await page.getByTestId("neo-input").press("Enter");
  await expect(bubble.getByTestId("neo-reply").last()).toContainText("Ich bin Neo");
  // questions about the own plan are answered from real data
  await page.getByTestId("neo-input").fill("Was steht heute an?");
  await page.getByTestId("neo-input").press("Enter");
  await expect(bubble.getByTestId("neo-reply").last()).toContainText("Wochenziel");
  await expect(bubble.getByTestId("neo-link").last()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(bubble).toBeHidden();
  await expect(neo).toBeFocused();

  // a finished unit shows the points it earned (effort, not correctness)
  await setupArea(page, "Punkte");
  await page.getByTestId("topic-card").filter({ hasText: "25 000" }).getByTestId("start-topic").click();
  await page.waitForURL(/\/learn\//);
  for (let i = 0; i < 5; i++) {
    await expect(page.getByTestId("submit-answer")).toBeVisible();
    await expect(page.getByText(`Aufgabe ${i + 1} von 5`)).toBeVisible();
    const radios = page.locator('input[type=radio][name^="q-"]');
    if (await radios.count()) await radios.first().check();
    const num = page.locator('input[id^="num-"]');
    if (await num.count()) await num.fill("1");
    const sels = page.locator('select[id^="m-"]');
    for (let k = 0; k < (await sels.count()); k++) await sels.nth(k).selectOption({ index: 1 });
    await page.getByTestId("submit-answer").click();
    await expect(page.getByTestId("feedback")).toBeVisible();
    await page.getByTestId("next-question").click();
  }
  await expect(page.getByTestId("unit-xp")).toContainText("+45 Punkte");
  // the first finished unit unlocks the "first step" badge
  await page.goto("/profile");
  await expect(page.locator('[data-badge="first_steps"]')).toHaveAttribute("data-earned", "true");
});
