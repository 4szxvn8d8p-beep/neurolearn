import { expect, test, type Page } from "@playwright/test";

/** Answers the visible trial question and waits until the next one (or another step) is shown. */
async function answer(page: Page) {
  const q = page.getByTestId("trial-question");
  const key = await q.getAttribute("data-key");
  await q.locator("fieldset").first().locator("label").first().click();
  await page.getByTestId("trial-submit").click();
  await expect(page.locator(`[data-testid="trial-question"][data-key="${key}"]`)).toHaveCount(0);
}

test("T01: profile test with intro, three worlds, brain breaks, distraction, recall, survey and result", async ({ page }) => {
  test.setTimeout(180_000);
  await page.clock.install();
  await page.goto("/profile/test");
  await expect(page.getByText("Finde heraus, womit du gut startest")).toBeVisible();
  await page.getByTestId("mode-silent").click();
  await page.getByTestId("intro-start").click();
  for (let exp = 0; exp < 3; exp++) {
    if (exp > 0) {
      await expect(page.getByText("Was passiert im Gehirn?")).toBeVisible();
      await page.getByTestId("brain-next").click();
    }
    await expect(page.getByText(`Experiment ${exp + 1} von 3`)).toBeVisible();
    // pause stops the timer
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByText("Pausiert.")).toBeVisible();
    await page.getByRole("button", { name: "Weiter" }).click();
    await page.getByTestId("learned").click();
    await expect(page.getByText("Frage 1 von 4")).toBeVisible();
    for (let q = 0; q < 4; q++) await answer(page);
  }
  await expect(page.getByText("Kurze Unterbrechung")).toBeVisible();
  await expect(page.getByTestId("to-recall")).toBeDisabled();
  await page.clock.runFor(31_000);
  await page.getByTestId("to-recall").click();
  for (let q = 0; q < 6; q++) await answer(page);
  await expect(page.getByText("Ein paar freiwillige Angaben")).toBeVisible();
  await page.getByTestId("finish-test").click();
  await expect(page.getByTestId("test-result")).toBeVisible();
  await expect(page.getByText("Geschafft!")).toBeVisible();
  // Neo explains the result step by step
  // visual result: 3D podium, why-pictures, myth check; Neo's story opens on request
  await expect(page.getByTestId("result-podium")).toBeVisible();
  await expect(page.getByTestId("myth-visual")).toBeVisible();
  await page.getByTestId("neo-more").click();
  const neo = page.getByTestId("neo-explainer");
  await expect(neo.getByText("Neo erklärt dein Ergebnis")).toBeVisible();
  await expect(neo.getByText("wie ich auf dein Startformat gekommen bin")).toBeVisible();
  await page.getByTestId("neo-next").click();
  await expect(neo.getByText("Direkt nach dem Lernen habe ich gezählt")).toBeVisible();
  await expect(page.getByText("kein fester Lerntyp")).toBeVisible();
  await page.getByTestId("result-to-profile").click();
  await page.waitForURL(/\/profile$/);
  await expect(page.getByText("Gemessene Leistung im Test")).toBeVisible();
});

test("age band junior: simpler wording, larger text, shorter test with three options and faces", async ({ page }) => {
  await page.goto("/welcome");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("age-junior").click();
  await expect(page.getByText("Super! Ich erkläre dir alles ganz einfach.")).toBeVisible();
  await page.getByTestId("age-next").click();
  await expect(page.locator("html")).toHaveAttribute("data-age", "junior");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hallo! Schön, dass du da bist");
  await page.getByTestId("start-test").click();
  await page.waitForURL("**/profile/test");
  await expect(page.getByText("Was hilft dir beim Merken?")).toBeVisible();
  await page.getByTestId("mode-silent").click();
  await expect(page.getByText(/15 Fragen · ca\. \d+ Minuten/)).toBeVisible();
  await expect(page.getByText("75 Sekunden pro Welt")).toBeVisible();
  await page.getByTestId("intro-start").click();
  await expect(page.getByText("noch 75 s")).toBeVisible();
  await page.getByTestId("learned").click();
  await expect(page.getByText("Frage 1 von 3")).toBeVisible();
  const q = page.getByTestId("trial-question");
  await expect(q.locator("fieldset").first().locator("label")).toHaveCount(3);
  // the optional confidence scale shows faces, still with an accessible value
  await expect(page.getByText("1 – geraten")).toBeAttached();

  // back to the standard band for any later test
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Middle School" }).click();
  await expect(page.getByText("Schulstufe gespeichert.")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-age", "middle");
});

test("existing profile without an age band is asked once on opening, then goes back to Today", async ({ page, request }) => {
  await request.patch("/api/profile", { data: { ageGroup: null } });
  await page.goto("/");
  await page.waitForURL("**/welcome");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("In welche Schule gehst du?");
  await page.getByTestId("age-senior").click();
  await page.getByTestId("age-next").click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.locator("html")).toHaveAttribute("data-age", "senior");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-age", "senior");
  await expect(page).toHaveURL((u) => u.pathname === "/");
});
