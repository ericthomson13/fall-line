import { expect, test } from "@playwright/test";

test("adding a lesson note updates the day view and becomes the client's standing plan", async ({ page }) => {
	await page.goto("/days/e2e-day-1");

	await page.getByText("Add lesson note").click();
	await page.getByLabel("Client").selectOption({ label: "E2E1" });
	await page.getByLabel("E2E Test Drill").check();
	await page.getByLabel("Outcome (1–5)").selectOption("4");
	await page.getByLabel("Notes").fill("Solid session via Playwright.");
	await page.getByLabel("Where to next").fill("e2e new plan from ui");
	await page.getByRole("button", { name: "Save note" }).click();

	await expect(page.getByText("Solid session via Playwright.")).toBeVisible();

	await page.goto("/clients/e2e-client-1");
	await expect(page.getByText("Standing plan")).toBeVisible();
	// Exact match: the plan text also appears (prefixed "Next: ") in the history list below.
	await expect(page.getByText("e2e new plan from ui", { exact: true })).toBeVisible();
});
