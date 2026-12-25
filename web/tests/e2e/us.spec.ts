import path from "node:path";
import { expect, test } from "@playwright/test";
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
