import { StravaActivitySchema, StravaLapSchema, type StravaActivity, type StravaLap } from "@/lib/schemas/strava";

const API_BASE = "https://www.strava.com/api/v3";

async function stravaGet(accessToken: string, path: string): Promise<unknown> {
	const res = await fetch(`${API_BASE}${path}`, {
		headers: { Authorization: `Bearer ${accessToken}` },
	});
	if (!res.ok) {
		throw new Error(`Strava API request failed: ${path} -> ${res.status} ${await res.text()}`);
	}
	return res.json();
}

/** Lists the athlete's activities with start dates in [after, before) (epoch seconds). */
export async function listActivities(accessToken: string, after: number, before: number): Promise<StravaActivity[]> {
	const raw = await stravaGet(accessToken, `/athlete/activities?after=${after}&before=${before}&per_page=50`);
	return StravaActivitySchema.array().parse(raw);
}

export async function getActivity(accessToken: string, activityId: number | string): Promise<StravaActivity> {
	const raw = await stravaGet(accessToken, `/activities/${activityId}`);
	return StravaActivitySchema.parse(raw);
}

export async function getActivityLaps(accessToken: string, activityId: number | string): Promise<StravaLap[]> {
	const raw = await stravaGet(accessToken, `/activities/${activityId}/laps`);
	return StravaLapSchema.array().parse(raw);
}
