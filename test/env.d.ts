import type { D1Migration } from "@cloudflare/vitest-pool-workers";

// TEST_MIGRATIONS is injected via vitest.config.mts's miniflare.bindings — it
// only exists in the test runtime, not in wrangler.jsonc, so `wrangler types`
// will never generate it. Merge it in here instead.
declare global {
	namespace Cloudflare {
		interface Env {
			TEST_MIGRATIONS: D1Migration[];
		}
	}
}

export {};
