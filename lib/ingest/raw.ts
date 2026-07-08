import { getEnv } from "@/lib/db/client";
import { newId } from "@/lib/db/ids";
import { insertIngestRaw } from "@/lib/db/queries";

/** Writes a raw provider payload to R2 first, then records it in ingest_raw. */
export async function storeRawPayload(input: {
	provider: string;
	ski_day_id?: string | null;
	payload: unknown;
	parse_status: "ok" | "needs_review";
}): Promise<string> {
	const env = await getEnv();
	const key = `raw/${input.provider}/${new Date().toISOString().slice(0, 10)}/${newId()}.json`;
	await env.RAW.put(key, JSON.stringify(input.payload, null, 2), {
		httpMetadata: { contentType: "application/json" },
	});
	return insertIngestRaw({
		provider: input.provider,
		ski_day_id: input.ski_day_id,
		payload_ref: key,
		parse_status: input.parse_status,
	});
}
