import { applyD1Migrations, createExecutionContext, env } from "cloudflare:test";
import { vi } from "vitest";

// lib/db/client.ts pulls bindings via @opennextjs/cloudflare's getCloudflareContext(),
// which relies on AsyncLocalStorage populated by the OpenNext request pipeline. That
// pipeline never runs here (tests import lib/ modules directly), so getCloudflareContext()
// would throw. Substitute it with the real test-runtime bindings instead.
vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: async () => ({
		env,
		cf: undefined,
		ctx: createExecutionContext(),
	}),
	initOpenNextCloudflareForDev: async () => {},
}));

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
