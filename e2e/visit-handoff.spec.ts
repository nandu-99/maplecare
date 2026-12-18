import { expect, test, type Page } from "@playwright/test";

const password = process.env.DEMO_PASSWORD;
const visitId = "beee3da0-4a0f-48b7-82e1-4d186e70e6fb";

async function signIn(page: Page, account: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(`${account}@maplecare.example`);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/office\/visits/);
}

test("demo credentials fill both fields without submitting the form", async ({ page }) => {
  test.skip(!password || process.env.ENABLE_DEMO_LOGIN !== "true", "Enable public demo credentials on the seeded test server.");
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Pat Office" }).click();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("pat@maplecare.example");
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue(password!);
  await expect(page).toHaveURL((url) => url.pathname === "/sign-in");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeFocused();
});

test("office and caregiver complete a handoff after a stale offline acknowledgment", async ({ browser }) => {
  test.skip(!password, "Set DEMO_PASSWORD and use a freshly migrated and seeded test server.");
  const officeContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const caregiverContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const office = await officeContext.newPage();
  const caregiver = await caregiverContext.newPage();
  try {
    await signIn(office, "pat");
    await office.getByRole("button", { name: "Take a tour" }).click();
    const tour = office.locator(".driver-popover");
    await expect(tour).toContainText("Step 1 of 4");
    await tour.getByRole("button", { name: "Next" }).click();
    await expect(tour).toContainText("See what needs attention");
    await tour.getByRole("button", { name: "Next" }).click();
    await expect(tour).toContainText("Narrow the queue");
    await tour.getByRole("button", { name: "Next" }).click();
    await expect(tour).toContainText("Open a visit");
    await tour.getByRole("button", { name: "Done" }).click();
    await expect(tour).toBeHidden();
    await expect(office.getByRole("cell", { name: "Briefing pending", exact: true })).toBeVisible();
    await office.getByRole("combobox", { name: "Readiness" }).click();
    await office.getByRole("option", { name: "Ready", exact: true }).click();
    await office.getByRole("button", { name: "Apply filters" }).click();
    await expect(office.getByText("No visits to show")).toBeVisible();
    await office.getByRole("link", { name: "Clear", exact: true }).click();
    await office.getByRole("link", { name: "Eleanor P.", exact: true }).click();
    await expect(office.getByRole("dialog", { name: "Eleanor P." })).toBeVisible();

    await signIn(caregiver, "maya");
    await caregiver.getByRole("button", { name: "Take a tour" }).click();
    const caregiverTour = caregiver.locator(".driver-popover");
    await expect(caregiverTour).toContainText("Step 1 of 3");
    await caregiver.keyboard.press("Escape");
    await expect(caregiverTour).toBeHidden();
    await caregiver.getByRole("link", { name: "Eleanor P.", exact: true }).click();
    await expect(caregiver).toHaveURL((url) => url.pathname === "/office/visits" && url.searchParams.get("visit") === visitId);
    const caregiverDrawer = caregiver.getByRole("dialog", { name: "Eleanor P." });
    await expect(caregiverDrawer.getByText("Version 1")).toBeVisible();
    await expect.poll(() => caregiver.evaluate(() =>
      document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await caregiverContext.setOffline(true);
    await caregiver.getByRole("button", { name: "I’ve read this" }).click();
    await expect(caregiver.getByText("Saved on this device · Waiting to sync")).toBeVisible();

    await office.getByRole("link", { name: "Open editor" }).click();
    await expect(office.getByRole("dialog", { name: "Briefing for Eleanor P." })).toBeVisible();
    await expect(office.getByText("Approved first-visit notes", { exact: true })).toBeVisible();
    const assistantRoute = `**/api/visits/${visitId}/briefing-assist`;
    await office.route(assistantRoute, (route) => route.fulfill({ status: 502,
      json: { error: "Couldn’t generate suggestions. You can keep editing manually." } }));
    await office.getByRole("button", { name: "Generate suggestions" }).click();
    await expect(office.getByRole("alert").filter({ hasText: "You can keep editing manually." })).toBeVisible();
    await expect(office.getByRole("textbox", { name: "Arrival instructions", exact: true })).toBeEditable();
    await office.unroute(assistantRoute);
    await office.getByRole("button", { name: "Generate suggestions" }).click();
    await expect(office.getByText("Local fixture preview.", { exact: false })).toBeVisible();
    await office.getByRole("button", { name: "Use suggestion for Visit instructions" }).click();
    await expect(office.getByText("Cited source", { exact: true })).toBeVisible();
    const unchanged = await (await office.request.get(`/api/visits/${visitId}`)).json();
    expect(unchanged.briefing.version).toBe(1);
    expect(unchanged.draft).toBeUndefined();
    await office.getByRole("textbox", { name: "Arrival instructions", exact: true }).fill("Use the side entrance and ring the bell marked Unit B.");
    await office.getByRole("tab", { name: "Preview & changes" }).click();
    await expect(office.getByText("Changed", { exact: true })).toBeVisible();
    await office.getByRole("button", { name: "Save draft" }).click();
    await expect(office.getByText("Draft saved.")).toBeVisible();
    await office.getByRole("button", { name: "Publish briefing" }).click();
    await expect(office.getByText("Version 2 published.", { exact: false })).toBeVisible();
    const published = await (await office.request.get(`/api/visits/${visitId}`)).json();
    expect(published.briefing.content.evidence.instructions).toEqual([
      { title: "Approved first-visit notes", quote: "Introduce yourself and confirm the morning routine before starting." },
    ]);

    await caregiverContext.setOffline(false);
    await expect(caregiver.getByText("The briefing changed while you were offline.", { exact: false })).toBeVisible();
    await expect(caregiver.getByText("Arrival instructions changed")).toBeVisible();
    await expect(caregiverDrawer.getByText("Version 2")).toBeVisible();
    await caregiver.getByRole("button", { name: "I’ve read this" }).click();
    await expect(caregiver.getByRole("button", { name: "Acknowledged", exact: true })).toBeDisabled();

    await caregiver.getByRole("button", { name: "Ask the office" }).click();
    await caregiver.getByRole("textbox", { name: "Question for the office" }).fill("Is that the entrance by the garden?");
    await caregiver.getByRole("button", { name: "Send question" }).click();
    await expect(caregiver.getByText("Waiting for the office")).toBeVisible();

    await office.getByRole("link", { name: "Back to visit" }).click();
    await expect(office.getByRole("dialog", { name: "Eleanor P." }).getByText("Question open")).toBeVisible();
    await expect(office.getByText("Earlier acknowledgment didn’t count")).toBeVisible();
    await office.getByRole("textbox", { name: "Office reply" }).fill("Yes, use the entrance by the garden.");
    await office.getByRole("button", { name: "Reply and resolve" }).click();
    await expect(office.getByRole("dialog", { name: "Eleanor P." }).getByText("Ready", { exact: true })).toBeVisible();
    await caregiver.reload();
    await expect(caregiver.getByText("Office reply: Yes, use the entrance by the garden.")).toBeVisible();

    await office.setViewportSize({ width: 820, height: 900 });
    const dialog = office.getByRole("dialog", { name: "Eleanor P." });
    await expect(dialog).toBeVisible();
    await office.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await office.getByRole("link", { name: "Eleanor P.", exact: true }).click();
    await dialog.getByRole("combobox", { name: "Caregiver" }).click();
    await office.getByRole("option", { name: "Jordan Bell", exact: true }).click();
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog.getByText("Assignment updated.")).toBeVisible();
    expect((await caregiver.goto(`/caregiver/visits/${visitId}`))?.status()).toBe(404);
  } finally {
    await officeContext.close();
    await caregiverContext.close();
  }
});

test("simulator displays delayed and duplicate events, offline rejection, and matching replay", async ({ page }) => {
  test.skip(!password || process.env.ENABLE_SIMULATOR !== "true", "Enable the simulator against a disposable seeded database.");
  await signIn(page, "dana");
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agency settings" })).toBeVisible();
  await page.getByRole("textbox", { name: "Office escalation recipient" }).fill("Weekend office");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Agency settings saved." })).toBeVisible();
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Handoff reports" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Eleanor P.", exact: true })).toBeVisible();
  const base = new URL(page.url()).origin;
  const headers = { origin: base };
  const seed = await (await page.request.get(`/api/visits/${visitId}`)).json();
  const maya = seed.people.find((person: { id: string; name: string }) => person.name === "Maya Reid");
  const created = await page.request.post("/api/visits", { headers, data: {
    agencyId: seed.visit.agencyId, clientName: "Simulator visit",
    scheduledAt: new Date(Date.now() + 60 * 60_000).toISOString(),
  } });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  const path = `/api/visits/${id}`;
  const content = { arrival: "Front entrance", instructions: "Confirm the routine", officeContact: "Call the office", sources: [] };
  for (const action of [{ type: "assign", caregiverId: maya.id }, { type: "save_draft", content }, { type: "publish", content }]) {
    expect((await page.request.post(path, { headers, data: action })).ok()).toBe(true);
  }
  await page.goto(`/office/visits?agency=${seed.visit.agencyId}&visit=${id}`);
  await page.getByRole("button", { name: "Queue simulated follow-up" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Follow-up queued" })).toBeVisible();
  await page.goto(`/demo/${id}`);
  await expect(page.getByRole("heading", { name: "Handoff simulator" })).toBeVisible();
  await page.getByRole("button", { name: "Run due jobs" }).click();
  await expect(page.getByRole("status")).toHaveText("Processed 1 job. Check the visit activity for the outcomes.");
  await page.getByRole("button", { name: "Capture offline acknowledgment" }).click();
  await page.getByRole("button", { name: "Deliver Jordan’s replacement" }).click();
  await expect(page.getByRole("status")).toHaveText("Provider event: applied.");
  await page.getByRole("button", { name: "Deliver delayed Maya event" }).click();
  await expect(page.getByRole("status")).toHaveText("Provider event: stale.");
  await page.getByRole("button", { name: "Repeat last provider event" }).click();
  await expect(page.getByRole("status")).toHaveText("Provider event: duplicate.");
  await page.getByRole("button", { name: "Reconcile unversioned event" }).click();
  await expect(page.getByRole("status")).toHaveText("Provider event: reconciled.");
  await page.getByRole("button", { name: "Send captured acknowledgment" }).click();
  await expect(page.getByRole("status")).toHaveText("Acknowledgment rejected: assignment changed.");
  await page.getByRole("button", { name: "Record clock-in" }).click();
  await expect(page.getByText("Started at", { exact: false })).toHaveCount(2);
  await expect(page.getByText("Replayed status matches the live handoff.", { exact: false })).toBeVisible();
});
