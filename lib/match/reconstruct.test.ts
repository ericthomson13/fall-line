import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encryptToken } from "@/lib/crypto/tokens";
import { listRunsForDay, upsertProviderAccount } from "@/lib/db/queries";
import { matchCarvMeanSlope, reconstructSkiDay } from "./reconstruct";

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function connectFakeStrava() {
	const encrypted = await encryptToken(
		JSON.stringify({ access_token: "fake-access", refresh_token: "fake-refresh" }),
		env.TOKEN_ENCRYPTION_KEY,
	);
	await upsertProviderAccount({
		provider: "strava",
		encrypted_tokens: encrypted,
		token_expires_at: new Date(Date.now() + 3600_000).toISOString(),
		athlete_id: "42",
	});
}

describe("matchCarvMeanSlope", () => {
	const window = (start: string, end: string) => ({ start_ts: start, end_ts: end, vertical_m: null, max_speed: null });

	it("attaches mean_slope_deg from a Carv run with matching timestamps", () => {
		const windows = [window("2026-01-15T16:05:00Z", "2026-01-15T16:12:00Z")];
		const carvRuns = [{ start_ts: "2026-01-15T16:05:30Z", end_ts: "2026-01-15T16:11:30Z", mean_slope_deg: 18.5 }];
		expect(matchCarvMeanSlope(windows, carvRuns)).toEqual([18.5]);
	});

	it("matches within tolerance despite clock skew (a few minutes off)", () => {
		const windows = [window("2026-01-15T16:05:00Z", "2026-01-15T16:12:00Z")];
		// starts 3 minutes before the Strava window's start — within the 5-minute tolerance
		const carvRuns = [{ start_ts: "2026-01-15T16:02:00Z", end_ts: "2026-01-15T16:09:00Z", mean_slope_deg: 22 }];
		expect(matchCarvMeanSlope(windows, carvRuns)).toEqual([22]);
	});

	it("does not match a Carv run far outside the tolerance window", () => {
		const windows = [window("2026-01-15T16:05:00Z", "2026-01-15T16:12:00Z")];
		const carvRuns = [{ start_ts: "2026-01-15T18:00:00Z", end_ts: "2026-01-15T18:07:00Z", mean_slope_deg: 22 }];
		expect(matchCarvMeanSlope(windows, carvRuns)).toEqual([null]);
	});

	it("averages segment slopes when the Carv run itself has no mean_slope_deg", () => {
		const windows = [window("2026-01-15T16:05:00Z", "2026-01-15T16:12:00Z")];
		const carvRuns = [
			{
				start_ts: "2026-01-15T16:05:00Z",
				end_ts: "2026-01-15T16:12:00Z",
				segments: [{ mean_slope_deg: 10 }, { mean_slope_deg: 20 }],
			},
		];
		expect(matchCarvMeanSlope(windows, carvRuns)).toEqual([15]);
	});

	it("returns null for a Carv run with no timestamps at all", () => {
		const windows = [window("2026-01-15T16:05:00Z", "2026-01-15T16:12:00Z")];
		const carvRuns = [{ mean_slope_deg: 30 }];
		expect(matchCarvMeanSlope(windows, carvRuns)).toEqual([null]);
	});

	it("matches multiple runs independently", () => {
		const windows = [
			window("2026-01-15T16:05:00Z", "2026-01-15T16:12:00Z"),
			window("2026-01-15T16:20:00Z", "2026-01-15T16:27:00Z"),
		];
		const carvRuns = [
			{ start_ts: "2026-01-15T16:05:00Z", end_ts: "2026-01-15T16:12:00Z", mean_slope_deg: 18.5 },
			{ start_ts: "2026-01-15T16:20:00Z", end_ts: "2026-01-15T16:27:00Z", mean_slope_deg: 22.1 },
		];
		expect(matchCarvMeanSlope(windows, carvRuns)).toEqual([18.5, 22.1]);
	});
});

describe("reconstructSkiDay (mocked Strava network, real D1)", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("throws a clear error when Strava isn't connected", async () => {
		await expect(reconstructSkiDay({ date: "2026-02-01", stravaActivityId: 123 })).rejects.toThrow(/not connected/);
	});

	it("builds ski_day + run rows from a Strava activity's laps; Carv reports unavailable (stub)", async () => {
		await connectFakeStrava();

		const mockFetch = fetch as unknown as ReturnType<typeof vi.fn>;
		mockFetch.mockImplementation(async (url: string) => {
			if (url.includes("/laps")) {
				return jsonResponse([
					{
						id: 1,
						lap_index: 0,
						start_date: "2026-02-01T16:00:00Z",
						elapsed_time: 300,
						moving_time: 300,
						total_elevation_gain: 200,
						max_speed: 12,
					},
					{
						id: 2,
						lap_index: 1,
						start_date: "2026-02-01T16:15:00Z",
						elapsed_time: 400,
						moving_time: 400,
						total_elevation_gain: 250,
						max_speed: 14,
					},
				]);
			}
			return jsonResponse({
				id: 999,
				name: "Ski Day",
				type: "AlpineSki",
				start_date: "2026-02-01T16:00:00Z",
				start_date_local: "2026-02-01T09:00:00-07:00",
				elapsed_time: 3600,
				moving_time: 3000,
			});
		});

		const result = await reconstructSkiDay({ date: "2026-02-01", stravaActivityId: 999 });
		expect(result.carv_status).toBe("unavailable");
		expect(result.run_ids).toHaveLength(2);

		const runs = await listRunsForDay(result.ski_day_id);
		expect(runs).toHaveLength(2);
		expect(runs[0].vertical_m).toBe(200);
		expect(runs[1].vertical_m).toBe(250);
		expect(runs[0].mean_slope_deg).toBeNull();
	});
});
