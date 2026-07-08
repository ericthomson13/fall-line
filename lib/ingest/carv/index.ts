import { storeRawPayload } from "@/lib/ingest/raw";
import { CarvSessionSchema, type CarvSession } from "@/lib/schemas/carv";

/**
 * ================= INTEGRATION POINT =================
 * Paste your existing Carv->Strava script's auth + fetch logic here. It
 * should authenticate with CARV_EMAIL / CARV_PASSWORD (see
 * .dev.vars.example), capture the bearer token the mobile app uses, and
 * call whatever undocumented endpoint returns a day's session (runs +
 * per-segment steepness). Return the raw, unparsed JSON as-is — validation
 * and R2 storage happen in ingestCarvSession below, not here.
 * =======================================================
 */
export async function fetchCarvSessionRaw(env: CloudflareEnv, date: string): Promise<unknown> {
	void env;
	void date;
	throw new Error(
		"Carv ingestion not implemented yet — paste the Carv->Strava script's fetch logic into " +
			"lib/ingest/carv/index.ts (fetchCarvSessionRaw).",
	);
}

export type CarvIngestResult =
	| { status: "ok"; session: CarvSession }
	| { status: "needs_review"; raw: unknown; error: string }
	| { status: "unavailable" };

/**
 * Fetches and defensively validates a Carv session for a ski day. The raw
 * payload is always written to R2 first (via storeRawPayload), so a Carv
 * shape change never loses data — it just flags ingest_raw.parse_status
 * instead of crashing the sync (ARCHITECTURE.md §4).
 */
export async function ingestCarvSession(env: CloudflareEnv, skiDayId: string, date: string): Promise<CarvIngestResult> {
	let raw: unknown;
	try {
		raw = await fetchCarvSessionRaw(env, date);
	} catch (err) {
		console.warn("Carv ingestion unavailable:", err instanceof Error ? err.message : err);
		return { status: "unavailable" };
	}

	const parsed = CarvSessionSchema.safeParse(raw);
	if (!parsed.success) {
		await storeRawPayload({ provider: "carv", ski_day_id: skiDayId, payload: raw, parse_status: "needs_review" });
		return { status: "needs_review", raw, error: parsed.error.message };
	}

	await storeRawPayload({ provider: "carv", ski_day_id: skiDayId, payload: raw, parse_status: "ok" });
	return { status: "ok", session: parsed.data };
}
