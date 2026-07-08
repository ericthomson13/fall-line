import { expect, test } from "@playwright/test";

test("root redirects to /days", async ({ page }) => {
	await page.goto("/");
	await expect(page).toHaveURL(/\/days$/);
});

test("day view lists the seeded run with its mean slope", async ({ page }) => {
	await page.goto("/days/e2e-day-1");
	await expect(page.getByRole("heading", { name: "2026-03-01" })).toBeVisible();
	await expect(page.getByText("20.5°")).toBeVisible();
	await expect(page.getByText("historical plan (should be superseded)")).toBeVisible();
});
