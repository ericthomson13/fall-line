import { z } from "zod";

export const StravaTokenResponseSchema = z.object({
	token_type: z.string(),
	access_token: z.string(),
	refresh_token: z.string(),
	expires_at: z.number(),
	expires_in: z.number(),
	athlete: z.object({ id: z.number() }).passthrough().optional(),
});
export type StravaTokenResponse = z.infer<typeof StravaTokenResponseSchema>;

export const StravaActivitySchema = z
	.object({
		id: z.number(),
		name: z.string(),
		type: z.string(),
		sport_type: z.string().optional(),
		start_date: z.string(),
		start_date_local: z.string(),
		elapsed_time: z.number(),
		moving_time: z.number(),
		total_elevation_gain: z.number().nullable().optional(),
		max_speed: z.number().nullable().optional(),
		average_speed: z.number().nullable().optional(),
		map: z.object({ summary_polyline: z.string().nullable().optional() }).passthrough().optional(),
	})
	.passthrough();
export type StravaActivity = z.infer<typeof StravaActivitySchema>;

export const StravaLapSchema = z
	.object({
		id: z.number(),
		lap_index: z.number(),
		start_date: z.string(),
		elapsed_time: z.number(),
		moving_time: z.number(),
		distance: z.number().nullable().optional(),
		total_elevation_gain: z.number().nullable().optional(),
		average_speed: z.number().nullable().optional(),
		max_speed: z.number().nullable().optional(),
	})
	.passthrough();
export type StravaLap = z.infer<typeof StravaLapSchema>;
