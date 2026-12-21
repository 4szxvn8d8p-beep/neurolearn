import path from "node:path";
import { expect, type Page } from "@playwright/test";

export const FIXTURE = path.resolve(__dirname, "../../../fixtures/Massstab.pdf");

/** Skips onboarding (if shown) and creates an area with the fixture PDF and a confirmed scale topic. */
export async function setupArea(page: Page, title: string) {
  await page.goto("/areas");
  await page.getByTestId("create-area").first().click();
  await page.getByLabel("Titel").fill(title);
  await page.getByRole("dialog").getByRole("button", { name: "Lernbereich erstellen" }).click();
  await page.waitForURL(/\/areas\/[0-9a-f-]{36}/);
  await page.locator("#pdf-input").setInputFiles(FIXTURE);
  await expect(page.getByText("Bereit").first()).toBeVisible();
  await page.getByRole("tab", { name: /Themen/ }).click();
  await page.getByTestId("propose-topics").click();
  await expect(page.getByTestId("topic-card").first()).toBeVisible();
  await page.getByTestId("topic-card").filter({ hasText: "25 000" }).getByTestId("confirm-topic").click();
  await expect(page.getByTestId("topic-card").filter({ hasText: "25 000" }).getByTestId("start-topic")).toBeVisible();
}

export async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
}
