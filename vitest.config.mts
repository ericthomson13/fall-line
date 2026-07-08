import path from "node:path";
import { fileURLToPath } from "node:url";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(async () => {
	const migrations = await readD1Migrations("./migrations");

	return {
		resolve: {
			alias: {
				"@": rootDir,
			},
		},
		plugins: [
			cloudflareTest({
				miniflare: {
					compatibilityDate: "2026-07-08",
					compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
					d1Databases: { DB: "test-db" },
					kvNamespaces: ["CACHE"],
					r2Buckets: ["RAW"],
					bindings: {
						TEST_MIGRATIONS: migrations,
						NEXTJS_ENV: "test",
						STRAVA_CLIENT_ID: "test-client-id",
						STRAVA_CLIENT_SECRET: "test-client-secret",
						STRAVA_REDIRECT_URI: "http://localhost:3000/api/strava/callback",
						// Test-only key, not a real secret. Generate a real one with: openssl rand -base64 32
						TOKEN_ENCRYPTION_KEY: "OY0v2n7z1c1HoPoLqvvscIoRYB0Mf+pLR6AHJc1lMQo=",
						CARV_EMAIL: "test@example.com",
						CARV_PASSWORD: "test-password",
					},
				},
			}),
		],
		test: {
			setupFiles: ["./test/setup.ts"],
			// e2e/*.spec.ts are Playwright tests (npm run test:e2e), not vitest's.
			// vitest's own defaults are just node_modules/.git — replicate those since setting
			// `exclude` replaces the default array rather than extending it.
			exclude: ["**/node_modules/**", "**/.git/**", "**/e2e/**"],
		},
	};
});
