import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { biologyPdf } from "../helpers/biology-pdf";
import { noHorizontalOverflow } from "./helpers";

/** US version: a first-time visitor without a saved language gets American English and US units. */
test.use({ storageState: { cookies: [], origins: [] }, locale: "en-US" });

const MAP_SCALE = path.resolve(__dirname, "../../../fixtures/Map-Scale.pdf");

test("US: English by default, school levels, inches and feet from upload to feedback", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What grade are you in?");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await expect(page.getByTestId("age-junior")).toContainText("Elementary School");
  await expect(page.getByTestId("age-middle")).toContainText(/Grades\s6\u2060?–\u2060?8/);
  await page.getByTestId("age-senior").click();
  await page.getByTestId("age-next").click();
  await expect(page.getByTestId("age-chip")).toHaveText("School level: High School");
  await page.getByTestId("later").click();
  await page.waitForURL((u) => u.pathname === "/");

  await page.goto("/areas");
  await page.getByTestId("create-area").first().click();
  await page.getByLabel("Title").fill("Geography test");
  await page.getByRole("dialog").getByRole("button", { name: "Create learning area" }).click();
  await page.waitForURL(/\/areas\/[0-9a-f-]{36}/);
  await page.locator("#pdf-input").setInputFiles(MAP_SCALE);
  await expect(page.getByText("Ready", { exact: true }).first()).toBeVisible();

  await page.locator("#coach-input").fill("How far is 4 inches on the trail map?");
  await page.keyboard.press("Enter");
  const reply = page.getByTestId("coach-reply").last();
  await expect(reply.getByTestId("coach-result")).toHaveText("4 in on the map equals 8,000 ft in real life.");
  await expect(reply).toContainText("One inch on the map equals 2,000 feet in real life.");

  await page.getByRole("tab", { name: /Topics/ }).click();
  await page.getByTestId("propose-topics").click();
  const topic = page.getByTestId("topic-card").filter({ hasText: "Trail Map (1 : 24,000)" });
  await topic.getByTestId("confirm-topic").click();
  await topic.getByTestId("start-topic").click();
  await page.waitForURL(/\/learn\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A route is 4 inches long on the map. How many feet is it in real life?");

  // the explanation as a video: segments are added up; without a voice on this device audio is not offered
  await page.getByRole("radio", { name: "Video", exact: true }).click();
  await page.getByTestId("film-play").click();
  await expect(page.getByTestId("scale-film")).toContainText("2 × 2,000 ft = 4,000 ft");
  await expect(page.getByRole("radio", { name: "Audio", exact: true })).toBeDisabled();
  await page.getByRole("radio", { name: "Text", exact: true }).click();
  await page.getByText("8,000 ft", { exact: true }).click();
  await page.getByTestId("submit-answer").click();
  await expect(page.getByTestId("feedback")).toHaveAttribute("data-correct", "true");
  await expect(page.getByTestId("feedback")).toContainText("4 × 2,000 ft = 8,000 ft");

  // task 2 asks for inches, tasks 3 and 4 are choice and match; task 5 takes "14,000" with a comma
  for (let i = 2; i <= 5; i++) {
    await page.getByTestId("next-question").click();
    const radios = page.locator('input[type=radio][name^="q-"]');
    if (await radios.count()) await radios.first().check();
    const num = page.locator('input[id^="num-"]');
    if (await num.count()) await num.fill(i === 5 ? "14,000" : "2");
    const sels = page.locator('select[id^="m-"]');
    for (let k = 0; k < (await sels.count()); k++) await sels.nth(k).selectOption({ index: 1 });
    await page.getByTestId("submit-answer").click();
    await expect(page.getByTestId("feedback")).toBeVisible();
    if (i === 2 || i === 5) await expect(page.getByTestId("feedback")).toHaveAttribute("data-correct", "true");
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/welcome");
  await expect(page.getByTestId("age-junior")).toBeVisible();
  await noHorizontalOverflow(page);
});

test("own notes without AI: fill-in tasks, a mistake, the next step and progress", async ({ page }) => {
  await page.goto("/areas");
  await page.getByTestId("create-area").first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Biology");
  await dialog.getByLabel("Kind of test").selectOption("unit_test");
  await dialog.getByRole("button", { name: "Create learning area" }).click();
  await page.waitForURL(/\/areas\/[0-9a-f-]{36}/);
  await expect(page.getByText("Unit test", { exact: true })).toBeVisible();
  await page.locator("#pdf-input").setInputFiles({ name: "Biology.pdf", mimeType: "application/pdf", buffer: Buffer.from(await biologyPdf()) });
  await expect(page.getByText("Ready").first()).toBeVisible();
  await page.getByRole("tab", { name: /Topics/ }).click();
  await page.getByTestId("propose-topics").click();
  const card = page.getByTestId("topic-card").first();
  await card.getByTestId("confirm-topic").click();
  await card.getByTestId("create-cloze").click();
  await expect(card.getByText("8 fill-in tasks are ready.")).toBeVisible();
  // the answers are not shown before practicing
  await expect(card.getByText("(Correct answer according to the draft)")).toHaveCount(0);
  await card.getByTestId("approve-all").click();
  await card.getByTestId("start-topic").click();
  await page.waitForURL(/\/learn\//);
  await expect(page.getByText("Which word is missing?")).toBeVisible();
  // question cards have no format choice
  await expect(page.getByRole("radiogroup", { name: "Current format" })).toHaveCount(0);
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`Task ${i} of 5`).first()).toBeVisible();
    await page.getByRole("radiogroup", { name: "Your answer" }).getByRole("radio").first().check();
    await page.getByTestId("submit-answer").click();
    await expect(page.getByTestId("feedback")).toBeVisible();
    await expect(page.getByTestId("feedback").getByRole("link", { name: "Biology.pdf" })).toBeVisible();
    if (i === 1) {
      await page.getByTestId("remove-task").click();
      await expect(page.getByText("The task will not come up again.")).toBeVisible();
    }
    await page.getByTestId("next-question").click();
  }
  await expect(page.getByTestId("summary")).toBeVisible();
  await expect(page.getByTestId("summary")).toContainText("That is a first hint, not a verdict.");
  await expect(page.getByTestId("next-review")).toBeVisible();
  await noHorizontalOverflow(page);
});

test("test with sound: audio and video play, then the tour through the app", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/settings");
  await expect(page.getByTestId("settings-tour")).toBeVisible();
  await patchProfile(page, { ageGroup: "junior", tourSeen: false });
  await page.goto("/profile/test");
  await expect(page.getByTestId("mode-sound")).toContainText("25 questions");
  await page.getByTestId("intro-start").click();
  const played: string[] = [];
  for (let world = 1; world <= 5; world++) {
    if (world > 1) await page.getByTestId("brain-next").click();
    await expect(page.getByText(`Experiment ${world} of 5`)).toBeVisible();
    for (const kind of ["audio-player", "video-player"]) {
      if (!(await page.getByTestId(kind).count())) continue;
      const player = page.getByTestId(kind);
      await player.getByTestId("play").click();
      await expect(player.getByTestId("play-time")).toHaveText(/0:0[1-9] \/ 0:(0[5-9]|1\d)/);
      // the pause of the test also stops the sound, and it stays stopped
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      const at = await player.getByTestId("play-time").textContent();
      await page.waitForTimeout(1200);
      expect(await player.getByTestId("play-time").textContent()).toBe(at);
      await page.getByRole("button", { name: "Resume" }).click();
      played.push(kind);
    }
    await page.getByTestId("learned").click();
    for (let q = 0; q < 3; q++) await answerTrial(page);
  }
  expect(played.sort()).toEqual(["audio-player", "video-player"]);
  await expect(page.getByTestId("to-recall")).toBeEnabled({ timeout: 40_000 });
  await page.getByTestId("to-recall").click();
  for (let q = 0; q < 10; q++) await answerTrial(page);
  await page.getByRole("radio", { name: "Video" }).click();
  await page.getByTestId("finish-test").click();
  await expect(page.getByTestId("test-result")).toBeVisible();

  // the tour starts from the result and points at the real elements
  await page.getByTestId("result-tour").click();
  const tour = page.getByTestId("tour");
  for (const [step, target] of [["welcome", null], ["today", "next-step"], ["points", "points"], ["areas", "create-area"], ["flow", null], ["profile", "start-format"], ["settings", "settings"], ["neo", "neo"]] as const) {
    await expect(tour).toHaveAttribute("data-step", step);
    await expect(tour.getByRole("heading")).toBeFocused();
    if (target) {
      await expect(page.getByTestId("tour-spot")).toBeVisible();
      await expect
        .poll(async () => {
          const spot = await page.getByTestId("tour-spot").boundingBox();
          const el = await page.locator(`[data-tour="${target}"]:visible`).first().boundingBox();
          return spot && el ? Math.round(Math.abs(spot.x + 8 - el.x) + Math.abs(spot.y + 8 - el.y)) : 999;
        })
        .toBeLessThanOrEqual(2);
    }
    if (step !== "neo") await page.getByTestId("tour-next").click();
  }
  await page.getByTestId("tour-done").click();
  await expect(tour).toHaveCount(0);

  // seen once: no offer on Today, but the settings can start it again; Escape ends it
  await page.goto("/");
  await expect(page.getByTestId("primary-action")).toBeVisible();
  await expect(page.getByTestId("tour-offer")).toHaveCount(0);
  await page.goto("/settings");
  await page.getByTestId("settings-tour").click();
  await expect(tour).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tour).toHaveCount(0);
  await patchProfile(page, { ageGroup: "senior" });
});

/** From the page itself, so it also reaches the service worker of the browser version. */
async function patchProfile(page: Page, body: Record<string, unknown>) {
  const status = await page.evaluate(async (b) => (await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).status, body);
  expect(status).toBe(200);
}

/** Answers the visible trial question with the first option. */
async function answerTrial(page: Page) {
  const q = page.getByTestId("trial-question");
  const key = await q.getAttribute("data-key");
  await q.locator("fieldset").first().locator("label").first().click();
  await page.getByTestId("trial-submit").click();
  await expect(page.locator(`[data-testid="trial-question"][data-key="${key}"]`)).toHaveCount(0);
}
