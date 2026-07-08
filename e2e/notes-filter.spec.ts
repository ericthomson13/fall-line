import { expect, test } from "@playwright/test";

test("notes page filters by client", async ({ page }) => {
	await page.goto("/notes");
	await page.getByRole("combobox").first().selectOption({ label: "E2E1" });
	await page.getByRole("button", { name: "Filter" }).click();
	await expect(page).toHaveURL(/client=e2e-client-1/);
	await expect(page.getByText("historical plan (should be superseded)")).toBeVisible();
});
