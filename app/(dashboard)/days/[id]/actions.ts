"use server";

import { revalidatePath } from "next/cache";
import { createLessonNote } from "@/lib/db/queries";
import { CreateLessonNoteSchema } from "@/lib/schemas/lesson-note";

export async function createLessonNoteAction(formData: FormData): Promise<void> {
	const skiDayId = String(formData.get("ski_day_id") ?? "");

	const input = CreateLessonNoteSchema.parse({
		ski_day_id: skiDayId,
		run_id: formData.get("run_id") || null,
		client_id: formData.get("client_id"),
		drill_ids: formData.getAll("drill_ids").map(String),
		outcome_rating: formData.get("outcome_rating") || null,
		body: formData.get("body") || null,
		where_to_next: formData.get("where_to_next") || null,
	});

	await createLessonNote(input);

	revalidatePath(`/days/${skiDayId}`);
	revalidatePath("/notes");
	revalidatePath("/clients");
}
