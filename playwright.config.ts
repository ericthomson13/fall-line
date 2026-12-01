import { defineConfig, devices } from "@playwright/test";

// Port defaults to 3000; override with E2E_PORT when something else holds it.
const raw = process.env.E2E_PORT;
const port = raw === undefined || raw === "" ? 3000 : Number(raw);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
	throw new Error(`E2E_PORT must be a port number between 1 and 65535, got "${raw}"`);
}
const baseURL = `http://localhost:${port}`;

export default defineConfig({
	testDir: "./e2e",
	// Tests share one local D1 instance (not isolated per-test like the vitest suite) — keep sequential.
	fullyParallel: false,
	workers: 1,
	retries: 0,
	reporter: "list",
	globalSetup: "./e2e/global-setup.ts",
	use: {
		baseURL,
		trace: "on-first-retry",
	},
	webServer: {
		command: `npm run dev -- --port ${port}`,
		url: baseURL,
		// Locally a server already on the port is only reused when E2E_REUSE_SERVER=1; otherwise a foreign server is an error.
		reuseExistingServer: !process.env.CI && process.env.E2E_REUSE_SERVER === "1",
		timeout: 30_000,
	},
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
