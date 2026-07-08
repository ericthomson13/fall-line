import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { storeRawPayload } from "./raw";

describe("storeRawPayload", () => {
	it("writes the payload to R2 and records an ingest_raw row pointing at it", async () => {
		const payload = { hello: "world" };
		const id = await storeRawPayload({ provider: "carv", payload, parse_status: "ok" });

		const row = await env.DB.prepare("SELECT * FROM ingest_raw WHERE id = ?").bind(id).first<{
			payload_ref: string;
			parse_status: string;
			provider: string;
		}>();
		expect(row?.provider).toBe("carv");
		expect(row?.parse_status).toBe("ok");
		expect(row?.payload_ref).toMatch(/^raw\/carv\//);

		const object = await env.RAW.get(row!.payload_ref);
		expect(object).not.toBeNull();
		const stored = await object!.json();
		expect(stored).toEqual(payload);
	});

	it("associates the raw row with a ski_day when given one", async () => {
		await env.DB.prepare("INSERT INTO ski_day (id, day_date, context) VALUES (?, ?, ?)")
			.bind("day-1", "2026-02-01", "resort")
			.run();

		const id = await storeRawPayload({
			provider: "strava",
			ski_day_id: "day-1",
			payload: { a: 1 },
			parse_status: "ok",
		});
		const row = await env.DB.prepare("SELECT ski_day_id FROM ingest_raw WHERE id = ?")
			.bind(id)
			.first<{ ski_day_id: string }>();
		expect(row?.ski_day_id).toBe("day-1");
	});

	it("marks needs_review without losing the raw payload", async () => {
		const payload = { unexpected: "shape", nested: { value: 42 } };
		const id = await storeRawPayload({ provider: "carv", payload, parse_status: "needs_review" });

		const row = await env.DB.prepare("SELECT payload_ref, parse_status FROM ingest_raw WHERE id = ?")
			.bind(id)
			.first<{ payload_ref: string; parse_status: string }>();
		expect(row?.parse_status).toBe("needs_review");

		const object = await env.RAW.get(row!.payload_ref);
		expect(await object!.json()).toEqual(payload);
	});
});
