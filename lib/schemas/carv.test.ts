import { describe, expect, it } from "vitest";
import { CarvSessionSchema } from "./carv";

describe("CarvSessionSchema (defensive, best-guess shape)", () => {
	it("accepts a well-formed session", () => {
		const input = {
			session_id: "abc123",
			date: "2026-01-15",
			runs: [
				{
					start_ts: "2026-01-15T16:05:00Z",
					end_ts: "2026-01-15T16:12:00Z",
					mean_slope_deg: 18.5,
					segments: [{ start_ts: "2026-01-15T16:05:00Z", end_ts: "2026-01-15T16:07:00Z", mean_slope_deg: 20 }],
				},
			],
		};
		expect(CarvSessionSchema.safeParse(input).success).toBe(true);
	});

	it("accepts an empty object — every field is optional by design", () => {
		expect(CarvSessionSchema.safeParse({}).success).toBe(true);
	});

	it("preserves unknown fields via passthrough instead of stripping them", () => {
		const result = CarvSessionSchema.safeParse({ session_id: 1, some_new_field: "surprise" });
		expect(result.success).toBe(true);
		if (result.success) {
			expect((result.data as Record<string, unknown>).some_new_field).toBe("surprise");
		}
	});

	it("rejects a non-object payload (Carv returning something unexpected entirely)", () => {
		expect(CarvSessionSchema.safeParse(["not", "an", "object"]).success).toBe(false);
		expect(CarvSessionSchema.safeParse("a string").success).toBe(false);
		expect(CarvSessionSchema.safeParse(null).success).toBe(false);
	});
});
