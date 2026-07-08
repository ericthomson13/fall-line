"use server";

import { redirect } from "next/navigation";
import { reconstructSkiDay } from "@/lib/match/reconstruct";

export async function syncDayAction(formData: FormData): Promise<void> {
	const date = String(formData.get("date") ?? "");
	const stravaActivityId = String(formData.get("strava_activity_id") ?? "");

	const result = await reconstructSkiDay({ date, stravaActivityId });
	redirect(`/days/${result.ski_day_id}`);
}
