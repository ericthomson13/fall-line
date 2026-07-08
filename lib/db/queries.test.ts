import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import {
	createLessonNote,
	createRun,
	createSkiDay,
	getProviderAccount,
	getSkiDay,
	insertIngestRaw,
	listLessonNotes,
	listRunsForDay,
	upsertProviderAccount,
} from "./queries";

async function insertClient(id: string, code: string) {
	await env.DB.prepare("INSERT INTO client (id, code) VALUES (?, ?)").bind(id, code).run();
}

async function insertDrill(id: string, name: string) {
	await env.DB.prepare("INSERT INTO drill (id, name) VALUES (?, ?)").bind(id, name).run();
}

describe("ski_day / run", () => {
	it("creates and retrieves a ski day", async () => {
		const id = await createSkiDay({ day_date: "2026-02-01", context: "resort", teaching: true });
		const day = await getSkiDay(id);
		expect(day).toMatchObject({ id, day_date: "2026-02-01", context: "resort", teaching: 1 });
	});

	it("returns null for a missing ski day", async () => {
		expect(await getSkiDay("does-not-exist")).toBeNull();
	});

	it("lists runs for a day ordered by start_ts ascending", async () => {
		const dayId = await createSkiDay({ day_date: "2026-02-01", context: "resort" });
		const laterId = await createRun({
			ski_day_id: dayId,
			source: "strava",
			start_ts: "2026-02-01T17:00:00Z",
			end_ts: "2026-02-01T17:05:00Z",
		});
		const earlierId = await createRun({
			ski_day_id: dayId,
			source: "strava",
			start_ts: "2026-02-01T16:00:00Z",
			end_ts: "2026-02-01T16:05:00Z",
		});

		const runs = await listRunsForDay(dayId);
		expect(runs.map((r) => r.id)).toEqual([earlierId, laterId]);
	});
});

describe("lesson notes + standing plan", () => {
	it("creates a lesson note with drills and lists it back with drill names joined", async () => {
		await insertClient("client-joined", "JM1");
		await insertDrill("drill-joined-1", "Hip drop");
		await insertDrill("drill-joined-2", "Pole plant timing");
		const dayId = await createSkiDay({ day_date: "2026-02-01", context: "resort" });

		const noteId = await createLessonNote({
			ski_day_id: dayId,
			client_id: "client-joined",
			drill_ids: ["drill-joined-1", "drill-joined-2"],
			outcome_rating: 4,
			body: "Solid session.",
			where_to_next: "Move to bumps.",
		});

		const notes = await listLessonNotes({ clientId: "client-joined" });
		expect(notes).toHaveLength(1);
		expect(notes[0].id).toBe(noteId);
		expect([...notes[0].drill_names].sort()).toEqual(["Hip drop", "Pole plant timing"]);
	});

	it("orders notes newest-first so the latest where_to_next is the standing plan", async () => {
		await insertClient("client-standing-plan", "SP1");
		const dayId = await createSkiDay({ day_date: "2026-02-01", context: "resort" });

		await createLessonNote({
			ski_day_id: dayId,
			client_id: "client-standing-plan",
			drill_ids: [],
			where_to_next: "first plan",
		});
		// Insert the second note with an explicit later created_at — D1's datetime('now') default is
		// second-resolution, so two inserts in the same test can otherwise land in the same second.
		await env.DB.prepare(
			"INSERT INTO lesson_note (id, ski_day_id, client_id, where_to_next, created_at) VALUES (?, ?, ?, ?, ?)",
		)
			.bind("note-standing-plan-2", dayId, "client-standing-plan", "second plan", "2099-01-01T00:00:00Z")
			.run();

		const notes = await listLessonNotes({ clientId: "client-standing-plan" });
		expect(notes[0].where_to_next).toBe("second plan");
	});

	it("filters by drillId", async () => {
		await insertClient("client-drill-filter", "DF1");
		await insertDrill("drill-filter-1", "Hip drop");
		await insertDrill("drill-filter-2", "Short bumps");
		const dayId = await createSkiDay({ day_date: "2026-02-01", context: "resort" });

		await createLessonNote({ ski_day_id: dayId, client_id: "client-drill-filter", drill_ids: ["drill-filter-1"] });
		await createLessonNote({ ski_day_id: dayId, client_id: "client-drill-filter", drill_ids: ["drill-filter-2"] });

		const filtered = await listLessonNotes({ drillId: "drill-filter-1" });
		expect(filtered).toHaveLength(1);
	});

	it("filters by skiDayId", async () => {
		await insertClient("client-day-filter", "DAF1");
		const dayA = await createSkiDay({ day_date: "2026-02-01", context: "resort" });
		const dayB = await createSkiDay({ day_date: "2026-02-02", context: "resort" });

		await createLessonNote({ ski_day_id: dayA, client_id: "client-day-filter", drill_ids: [] });
		await createLessonNote({ ski_day_id: dayB, client_id: "client-day-filter", drill_ids: [] });

		const filtered = await listLessonNotes({ skiDayId: dayA });
		expect(filtered).toHaveLength(1);
		expect(filtered[0].ski_day_id).toBe(dayA);
	});
});

describe("provider_account upsert", () => {
	it("inserts on first call and updates the same row on the second (unique per provider)", async () => {
		await upsertProviderAccount({ provider: "strava", encrypted_tokens: "enc-1", athlete_id: "111" });
		const first = await getProviderAccount("strava");
		expect(first?.encrypted_tokens).toBe("enc-1");

		await upsertProviderAccount({ provider: "strava", encrypted_tokens: "enc-2", athlete_id: "111" });
		const second = await getProviderAccount("strava");
		expect(second?.encrypted_tokens).toBe("enc-2");
		expect(second?.id).toBe(first?.id);

		const count = await env.DB.prepare("SELECT COUNT(*) as n FROM provider_account").first<{ n: number }>();
		expect(count?.n).toBe(1);
	});
});

describe("ingest_raw", () => {
	it("records a raw ingest row", async () => {
		const dayId = await createSkiDay({ day_date: "2026-02-01", context: "resort" });
		const id = await insertIngestRaw({
			provider: "carv",
			ski_day_id: dayId,
			payload_ref: "raw/carv/x.json",
			parse_status: "needs_review",
		});
		const row = await env.DB.prepare("SELECT * FROM ingest_raw WHERE id = ?").bind(id).first<{ parse_status: string }>();
		expect(row?.parse_status).toBe("needs_review");
	});
});
