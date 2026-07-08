import { z } from "zod";

/**
 * Best-guess schema for Carv session payloads. Carv's backend is
 * undocumented and unofficial (see ARCHITECTURE.md §4) — this shape is a
 * placeholder based on what the app's UI exposes (per-run steepness), NOT a
 * confirmed contract.
 *
 * TODO: replace with the real shape once the existing Carv->Strava script is
 * pasted into lib/ingest/carv/index.ts (see the INTEGRATION POINT there).
 * Every field here is optional/passthrough on purpose so a shape mismatch
 * degrades to `needs_review` instead of throwing.
 */
export const CarvSegmentSchema = z
	.object({
		start_ts: z.string().optional(),
		end_ts: z.string().optional(),
		mean_slope_deg: z.number().nullable().optional(),
	})
	.passthrough();

export const CarvRunSchema = z
	.object({
		start_ts: z.string().optional(),
		end_ts: z.string().optional(),
		segments: z.array(CarvSegmentSchema).optional(),
		mean_slope_deg: z.number().nullable().optional(),
	})
	.passthrough();

export const CarvSessionSchema = z
	.object({
		session_id: z.union([z.string(), z.number()]).optional(),
		date: z.string().optional(),
		runs: z.array(CarvRunSchema).optional(),
	})
	.passthrough();

export type CarvSegment = z.infer<typeof CarvSegmentSchema>;
export type CarvRun = z.infer<typeof CarvRunSchema>;
export type CarvSession = z.infer<typeof CarvSessionSchema>;
