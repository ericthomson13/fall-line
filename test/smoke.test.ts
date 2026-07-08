import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { createSkiDay, getSkiDay } from "@/lib/db/queries";

describe("test harness", () => {
	it("has D1/KV/R2 bindings available", () => {
		expect(env.DB).toBeDefined();
		expect(env.CACHE).toBeDefined();
		expect(env.RAW).toBeDefined();
	});

	it("applied migrations (ski_day table exists)", async () => {
		const result = await env.DB.prepare(
			"SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'ski_day'",
		).first();
		expect(result).not.toBeNull();
	});

	it("lib/db/queries.ts works through the mocked getCloudflareContext", async () => {
		const id = await createSkiDay({ day_date: "2026-02-01", context: "resort", teaching: true });
		const day = await getSkiDay(id);
		expect(day?.day_date).toBe("2026-02-01");
	});
});
