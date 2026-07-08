import { describe, expect, it } from "vitest";
import { CreateLessonNoteSchema } from "./lesson-note";

describe("CreateLessonNoteSchema", () => {
	it("parses a full valid input", () => {
		const result = CreateLessonNoteSchema.parse({
			ski_day_id: "day-1",
			run_id: "run-1",
			client_id: "client-1",
			drill_ids: ["drill-1", "drill-2"],
			outcome_rating: 4,
			body: "Great session.",
			where_to_next: "Try pole plants.",
		});
		expect(result.drill_ids).toEqual(["drill-1", "drill-2"]);
		expect(result.outcome_rating).toBe(4);
	});

	it("defaults drill_ids to an empty array when omitted", () => {
		const result = CreateLessonNoteSchema.parse({ ski_day_id: "day-1", client_id: "client-1" });
		expect(result.drill_ids).toEqual([]);
	});

	it("coerces a string outcome_rating from form data", () => {
		const result = CreateLessonNoteSchema.parse({ ski_day_id: "day-1", client_id: "client-1", outcome_rating: "3" });
		expect(result.outcome_rating).toBe(3);
	});

	it("keeps an explicit null outcome_rating as null (no rating selected)", () => {
		const result = CreateLessonNoteSchema.parse({ ski_day_id: "day-1", client_id: "client-1", outcome_rating: null });
		expect(result.outcome_rating).toBeNull();
	});

	it("rejects an outcome_rating outside 1-5", () => {
		expect(() =>
			CreateLessonNoteSchema.parse({ ski_day_id: "day-1", client_id: "client-1", outcome_rating: 6 }),
		).toThrow();
	});

	it("requires ski_day_id and client_id", () => {
		expect(() => CreateLessonNoteSchema.parse({})).toThrow();
	});
});
