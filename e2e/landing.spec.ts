import { expect, test } from "@playwright/test";

test("the landing walkthrough fits three widths and runs by keyboard with reduced motion", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Know who’s ready for the first visit.");
    await expect(page.getByRole("link", { name: "Try the demo" }).first()).toBeInViewport();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 1440) {
      await page.evaluate(() => document.fonts.ready);
      expect((await page.getByRole("heading", { level: 1 }).boundingBox())?.height).toBeLessThan(140);
      const scheduler = await page.getByRole("region", { name: "Scheduler view" }).first().boundingBox();
      const caregiver = await page.getByRole("region", { name: "Caregiver view" }).boundingBox();
      expect(scheduler).not.toBeNull();
      expect(caregiver).not.toBeNull();
      expect(caregiver!.x).toBeGreaterThan(scheduler!.x);
      expect(caregiver!.y).toBe(scheduler!.y);
    }
    const walkthrough = page.getByRole("tablist", { name: "Visit walkthrough steps" });
    await walkthrough.getByRole("tab", { name: "Caregiver replaced", exact: false }).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(walkthrough.getByRole("tab", { name: "Briefing updated", exact: false })).toHaveAttribute("aria-selected", "true");
    if (width === 390) {
      await expect(page.getByRole("tab", { name: "Caregiver", exact: true })).toHaveCount(1);
      await page.getByRole("tab", { name: "Caregiver", exact: true }).click();
      await expect(page.getByRole("tabpanel", { name: "Caregiver", exact: true })
        .getByText("Arrival instructions changed", { exact: true })).toBeVisible();
    }
    await walkthrough.getByRole("tab", { name: "Visit ready", exact: false }).click();
    await expect(page.getByRole("status").filter({ hasText: "Visit ready. Ready." })).toBeAttached();
    if (width === 1440) {
      await expect(page.getByText("Coverage update", { exact: true })).toBeVisible();
      await expect(page.getByText("Entrance updated", { exact: true })).toBeVisible();
    }
    if (process.env.CAPTURE_LANDING === "true") {
      await page.evaluate(() => { window.scrollTo(0, 0); });
      await page.screenshot({ path: info.outputPath(`landing-${width}.png`), fullPage: true, animations: "disabled" });
    }
  }
});

test("the landing preview starts on its own and can be paused and replayed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const walkthrough = page.getByRole("tablist", { name: "Visit walkthrough steps" });
  await expect(walkthrough.getByRole("tab", { name: "Caregiver called out" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Pause preview" })).toBeVisible();
  await page.getByRole("button", { name: "Pause preview" }).click();
  await expect(page.getByRole("button", { name: "Play preview" })).toBeVisible();
  await page.getByRole("button", { name: "Play preview" }).click();
  await expect(walkthrough.getByRole("tab", { name: "Caregiver replaced", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(walkthrough.getByRole("tab", { name: "Briefing updated", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(walkthrough.getByRole("tab", { name: "Visit ready", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Acknowledged by Jordan")).toBeVisible();
  await page.getByRole("button", { name: "Replay preview" }).click();
  await expect(walkthrough.getByRole("tab", { name: "Caregiver called out" })).toHaveAttribute("aria-selected", "true");
});

test("the sticky workflow navigation follows the local chapters", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("link", { name: "See how it works" }).click();
  const chapters = page.getByRole("navigation", { name: "Workflow chapters" });
  await chapters.getByRole("link", { name: "Briefing updates" }).click();
  await expect(chapters.getByRole("link", { name: "Briefing updates" })).toHaveAttribute("aria-current", "location");
  await expect(page.getByRole("heading", { name: "A change at the office reaches the right caregiver." })).toBeInViewport();
  await page.getByRole("link", { name: "Activity history", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Every change leaves a trail." })).toBeInViewport();
});

test("the footer links to the workflow and back to the hero", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "First Visit Readiness" })).toBeVisible();
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Open the demo" })).toHaveAttribute("href", "/demo");
  await footer.getByRole("link", { name: "Visit readiness", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Know what’s ready before the visit starts." })).toBeInViewport();
  await footer.getByRole("link", { name: "Back to top" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});

test("public sandbox runs independently and resets after rejecting a stale acknowledgment", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Try the demo" }).first().click();
  await expect(page.getByRole("heading", { name: "Try the first-visit handoff" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Step 1 of 6" })).toBeVisible();
  const progress = page.getByRole("list", { name: "Handoff steps" });
  await expect(progress.getByRole("listitem").filter({ hasText: "Clock in" })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("button", { name: "Record clock-in" })).toHaveCount(0);
  await page.getByRole("button", { name: "Assign Jordan" }).click();
  await expect(page.getByRole("heading", { name: "Step 2 of 6" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Caregiver" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Scheduler" }).click();
  await expect(page.getByText("9:00 AM · Jordan Bell")).toBeVisible();
  await page.getByRole("button", { name: "Capture offline acknowledgment" }).click();
  await page.getByRole("button", { name: "Publish revised briefing" }).click();
  await expect(page.getByText("Arrival instructions changed")).toBeVisible();
  await page.getByRole("button", { name: "Send offline acknowledgment" }).click();
  await expect(page.getByRole("status")).toContainText("Earlier acknowledgment rejected.");
  await page.getByRole("button", { name: "I’ve read this" }).click();
  await page.getByRole("button", { name: "Record clock-in" }).click();
  await expect(page.getByRole("heading", { name: "All 6 steps complete" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Eleanor’s visit is underway" })).toBeFocused();
  await expect(page.getByText("Started at 9:00 AM")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Ready.");
  const independent = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    await independent.goto("/demo");
    await expect(independent.getByRole("status")).toContainText("Needs coverage");
  } finally {
    await independent.close();
  }
  await page.getByRole("button", { name: "Reset scenario" }).click();
  await expect(page.getByRole("heading", { name: "Step 1 of 6" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Scenario reset. Assign Jordan to begin.");
  await page.getByRole("link", { name: "Open dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
});
