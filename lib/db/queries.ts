import { getDb } from "@/lib/db/client";
import { newId } from "@/lib/db/ids";

export type SkiDay = {
	id: string;
	day_date: string;
	context: "resort" | "backcountry";
	teaching: number;
	notes: string | null;
	created_at: string;
};

export type Run = {
	id: string;
	ski_day_id: string;
	source: "strava" | "garmin" | "carv";
	start_ts: string;
	end_ts: string;
	vertical_m: number | null;
	max_speed: number | null;
	mean_slope_deg: number | null;
	track_ref: string | null;
	teaching_zone_id: string | null;
	created_at: string;
};

export type Client = {
	id: string;
	code: string;
	ability_level: string | null;
	notes: string | null;
	created_at: string;
};

export type Drill = {
	id: string;
	name: string;
	description: string | null;
	suitable_levels: string | null;
	typical_pitch: string | null;
	created_at: string;
};

export type LessonNote = {
	id: string;
	ski_day_id: string;
	run_id: string | null;
	teaching_zone_id: string | null;
	client_id: string;
	outcome_rating: number | null;
	body: string | null;
	where_to_next: string | null;
	created_at: string;
};

export async function listSkiDays(): Promise<SkiDay[]> {
	const db = await getDb();
	const { results } = await db.prepare("SELECT * FROM ski_day ORDER BY day_date DESC").all<SkiDay>();
	return results;
}

export async function getSkiDay(id: string): Promise<SkiDay | null> {
	const db = await getDb();
	return db.prepare("SELECT * FROM ski_day WHERE id = ?").bind(id).first<SkiDay>();
}

export async function listRunsForDay(skiDayId: string): Promise<Run[]> {
	const db = await getDb();
	const { results } = await db
		.prepare("SELECT * FROM run WHERE ski_day_id = ? ORDER BY start_ts ASC")
		.bind(skiDayId)
		.all<Run>();
	return results;
}

export async function getRun(id: string): Promise<Run | null> {
	const db = await getDb();
	return db.prepare("SELECT * FROM run WHERE id = ?").bind(id).first<Run>();
}

export async function listClients(): Promise<Client[]> {
	const db = await getDb();
	const { results } = await db.prepare("SELECT * FROM client ORDER BY code ASC").all<Client>();
	return results;
}

export async function getClient(id: string): Promise<Client | null> {
	const db = await getDb();
	return db.prepare("SELECT * FROM client WHERE id = ?").bind(id).first<Client>();
}

export async function listDrills(): Promise<Drill[]> {
	const db = await getDb();
	const { results } = await db.prepare("SELECT * FROM drill ORDER BY name ASC").all<Drill>();
	return results;
}

export type LessonNoteWithDrills = LessonNote & { drill_ids: string[]; drill_names: string[] };

/**
 * Lesson notes newest-first, optionally filtered by client and/or drill.
 * The client's most recent `where_to_next` (row 0 when filtered by client)
 * is the standing plan per ARCHITECTURE.md §3.
 */
export async function listLessonNotes(filter?: {
	clientId?: string;
	drillId?: string;
	skiDayId?: string;
}): Promise<LessonNoteWithDrills[]> {
	const db = await getDb();
	const clauses: string[] = [];
	const params: string[] = [];

	if (filter?.clientId) {
		clauses.push("ln.client_id = ?");
		params.push(filter.clientId);
	}
	if (filter?.drillId) {
		clauses.push("EXISTS (SELECT 1 FROM lesson_note_drill lnd WHERE lnd.lesson_note_id = ln.id AND lnd.drill_id = ?)");
		params.push(filter.drillId);
	}
	if (filter?.skiDayId) {
		clauses.push("ln.ski_day_id = ?");
		params.push(filter.skiDayId);
	}

	const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
	const { results: notes } = await db
		.prepare(`SELECT ln.* FROM lesson_note ln ${where} ORDER BY ln.created_at DESC`)
		.bind(...params)
		.all<LessonNote>();

	if (notes.length === 0) return [];

	const noteIds = notes.map((n) => n.id);
	const placeholders = noteIds.map(() => "?").join(",");
	const { results: drillRows } = await db
		.prepare(
			`SELECT lnd.lesson_note_id, d.id AS drill_id, d.name AS drill_name
			 FROM lesson_note_drill lnd JOIN drill d ON d.id = lnd.drill_id
			 WHERE lnd.lesson_note_id IN (${placeholders})`,
		)
		.bind(...noteIds)
		.all<{ lesson_note_id: string; drill_id: string; drill_name: string }>();

	const drillsByNote = new Map<string, { ids: string[]; names: string[] }>();
	for (const row of drillRows) {
		const entry = drillsByNote.get(row.lesson_note_id) ?? { ids: [], names: [] };
		entry.ids.push(row.drill_id);
		entry.names.push(row.drill_name);
		drillsByNote.set(row.lesson_note_id, entry);
	}

	return notes.map((n) => ({
		...n,
		drill_ids: drillsByNote.get(n.id)?.ids ?? [],
		drill_names: drillsByNote.get(n.id)?.names ?? [],
	}));
}

export async function createLessonNote(input: {
	ski_day_id: string;
	run_id?: string | null;
	client_id: string;
	drill_ids: string[];
	outcome_rating?: number | null;
	body?: string | null;
	where_to_next?: string | null;
}): Promise<string> {
	const db = await getDb();
	const id = newId();

	const statements = [
		db
			.prepare(
				`INSERT INTO lesson_note (id, ski_day_id, run_id, client_id, outcome_rating, body, where_to_next)
				 VALUES (?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				id,
				input.ski_day_id,
				input.run_id ?? null,
				input.client_id,
				input.outcome_rating ?? null,
				input.body ?? null,
				input.where_to_next ?? null,
			),
		...input.drill_ids.map((drillId) =>
			db.prepare(`INSERT INTO lesson_note_drill (lesson_note_id, drill_id) VALUES (?, ?)`).bind(id, drillId),
		),
	];

	await db.batch(statements);
	return id;
}

export async function createSkiDay(input: {
	day_date: string;
	context: "resort" | "backcountry";
	teaching?: boolean;
	notes?: string | null;
}): Promise<string> {
	const db = await getDb();
	const id = newId();
	await db
		.prepare(`INSERT INTO ski_day (id, day_date, context, teaching, notes) VALUES (?, ?, ?, ?, ?)`)
		.bind(id, input.day_date, input.context, input.teaching ? 1 : 0, input.notes ?? null)
		.run();
	return id;
}

export async function createRun(input: {
	ski_day_id: string;
	source: "strava" | "garmin" | "carv";
	start_ts: string;
	end_ts: string;
	vertical_m?: number | null;
	max_speed?: number | null;
	mean_slope_deg?: number | null;
	track_ref?: string | null;
}): Promise<string> {
	const db = await getDb();
	const id = newId();
	await db
		.prepare(
			`INSERT INTO run (id, ski_day_id, source, start_ts, end_ts, vertical_m, max_speed, mean_slope_deg, track_ref)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			id,
			input.ski_day_id,
			input.source,
			input.start_ts,
			input.end_ts,
			input.vertical_m ?? null,
			input.max_speed ?? null,
			input.mean_slope_deg ?? null,
			input.track_ref ?? null,
		)
		.run();
	return id;
}

export async function upsertProviderAccount(input: {
	provider: "strava" | "garmin" | "carv";
	encrypted_tokens: string;
	token_expires_at?: string | null;
	athlete_id?: string | null;
}): Promise<void> {
	const db = await getDb();
	const existing = await db
		.prepare("SELECT id FROM provider_account WHERE provider = ?")
		.bind(input.provider)
		.first<{ id: string }>();

	if (existing) {
		await db
			.prepare(
				`UPDATE provider_account SET encrypted_tokens = ?, token_expires_at = ?, athlete_id = ? WHERE provider = ?`,
			)
			.bind(input.encrypted_tokens, input.token_expires_at ?? null, input.athlete_id ?? null, input.provider)
			.run();
		return;
	}

	await db
		.prepare(
			`INSERT INTO provider_account (id, provider, encrypted_tokens, token_expires_at, athlete_id) VALUES (?, ?, ?, ?, ?)`,
		)
		.bind(newId(), input.provider, input.encrypted_tokens, input.token_expires_at ?? null, input.athlete_id ?? null)
		.run();
}

export async function getProviderAccount(
	provider: "strava" | "garmin" | "carv",
): Promise<{ id: string; encrypted_tokens: string; token_expires_at: string | null; athlete_id: string | null } | null> {
	const db = await getDb();
	return db
		.prepare("SELECT id, encrypted_tokens, token_expires_at, athlete_id FROM provider_account WHERE provider = ?")
		.bind(provider)
		.first();
}

export async function insertIngestRaw(input: {
	provider: string;
	ski_day_id?: string | null;
	payload_ref: string;
	parse_status: "ok" | "needs_review";
}): Promise<string> {
	const db = await getDb();
	const id = newId();
	await db
		.prepare(`INSERT INTO ingest_raw (id, provider, ski_day_id, payload_ref, parse_status) VALUES (?, ?, ?, ?, ?)`)
		.bind(id, input.provider, input.ski_day_id ?? null, input.payload_ref, input.parse_status)
		.run();
	return id;
}
