import { getEnv } from "@/lib/db/client";
import { createRun, createSkiDay } from "@/lib/db/queries";
import { ingestCarvSession } from "@/lib/ingest/carv";
import { getActivity, getActivityLaps } from "@/lib/ingest/strava/client";
import { getValidAccessToken } from "@/lib/ingest/strava/oauth";
import type { CarvRun, CarvSession } from "@/lib/schemas/carv";
import type { StravaActivity, StravaLap } from "@/lib/schemas/strava";

// GPS/clock skew tolerance when overlapping Strava run windows with Carv timestamps.
const OVERLAP_TOLERANCE_MS = 5 * 60 * 1000;

type RunWindow = { start_ts: string; end_ts: string; vertical_m: number | null; max_speed: number | null };

function lapsToRunWindows(activity: StravaActivity, laps: StravaLap[]): RunWindow[] {
	if (laps.length === 0) {
		const start = new Date(activity.start_date);
		const end = new Date(start.getTime() + activity.elapsed_time * 1000);
		return [
			{
				start_ts: start.toISOString(),
				end_ts: end.toISOString(),
				vertical_m: activity.total_elevation_gain ?? null,
				max_speed: activity.max_speed ?? null,
			},
		];
	}

	return laps
		.slice()
		.sort((a, b) => a.lap_index - b.lap_index)
		.map((lap) => {
			const start = new Date(lap.start_date);
			const end = new Date(start.getTime() + lap.elapsed_time * 1000);
			return {
				start_ts: start.toISOString(),
				end_ts: end.toISOString(),
				vertical_m: lap.total_elevation_gain ?? null,
				max_speed: lap.max_speed ?? null,
			};
		});
}

function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number, toleranceMs: number): boolean {
	return aStart - toleranceMs <= bEnd && bStart - toleranceMs <= aEnd;
}

function averageSegmentSlope(carvRun: CarvRun): number | null {
	const values = (carvRun.segments ?? [])
		.map((s) => s.mean_slope_deg)
		.filter((v): v is number => typeof v === "number");
	if (values.length === 0) return null;
	return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Matches Carv runs onto Strava-derived run windows by timestamp overlap,
 * tolerant to clock skew and GPS noise (ARCHITECTURE.md §4 "Run matching").
 * Real GPS-corridor matching is a v2 concern (teaching_zone); this is
 * deliberately just a time-window heuristic for v1.
 */
export function matchCarvMeanSlope(runWindows: RunWindow[], carvRuns: CarvRun[]): (number | null)[] {
	return runWindows.map((window) => {
		const windowStart = new Date(window.start_ts).getTime();
		const windowEnd = new Date(window.end_ts).getTime();

		const matched = carvRuns.filter((carvRun) => {
			if (!carvRun.start_ts || !carvRun.end_ts) return false;
			const carvStart = new Date(carvRun.start_ts).getTime();
			const carvEnd = new Date(carvRun.end_ts).getTime();
			if (Number.isNaN(carvStart) || Number.isNaN(carvEnd)) return false;
			return intervalsOverlap(windowStart, windowEnd, carvStart, carvEnd, OVERLAP_TOLERANCE_MS);
		});

		const slopes = matched
			.map((r) => r.mean_slope_deg ?? averageSegmentSlope(r))
			.filter((v): v is number => typeof v === "number");

		if (slopes.length === 0) return null;
		return slopes.reduce((sum, v) => sum + v, 0) / slopes.length;
	});
}

export type ReconstructResult = {
	ski_day_id: string;
	run_ids: string[];
	carv_status: "ok" | "needs_review" | "unavailable";
};

/**
 * Builds a ski_day + run rows from one Strava activity for a date, and
 * best-effort attaches Carv mean_slope_deg to matching runs. Carv ingestion
 * is a stub until the real script is pasted into lib/ingest/carv/index.ts —
 * until then this always reconstructs from Strava alone and carv_status
 * comes back "unavailable".
 */
export async function reconstructSkiDay(input: {
	date: string; // YYYY-MM-DD, used for the ski_day row and Carv lookup
	stravaActivityId: number | string;
	teaching?: boolean;
}): Promise<ReconstructResult> {
	const env = await getEnv();
	const accessToken = await getValidAccessToken(env);
	if (!accessToken) {
		throw new Error("Strava is not connected — visit /connect first.");
	}

	const [activity, laps] = await Promise.all([
		getActivity(accessToken, input.stravaActivityId),
		getActivityLaps(accessToken, input.stravaActivityId),
	]);

	const skiDayId = await createSkiDay({
		day_date: input.date,
		context: "resort",
		teaching: input.teaching ?? true,
	});

	const runWindows = lapsToRunWindows(activity, laps);

	const carvResult = await ingestCarvSession(env, skiDayId, input.date);
	const carvRuns: CarvRun[] = carvResult.status === "ok" ? ((carvResult.session as CarvSession).runs ?? []) : [];
	const slopes = matchCarvMeanSlope(runWindows, carvRuns);

	const runIds: string[] = [];
	for (let i = 0; i < runWindows.length; i++) {
		const window = runWindows[i];
		const runId = await createRun({
			ski_day_id: skiDayId,
			source: "strava",
			start_ts: window.start_ts,
			end_ts: window.end_ts,
			vertical_m: window.vertical_m,
			max_speed: window.max_speed,
			mean_slope_deg: slopes[i],
		});
		runIds.push(runId);
	}

	return { ski_day_id: skiDayId, run_ids: runIds, carv_status: carvResult.status };
}
