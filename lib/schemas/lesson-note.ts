import { z } from "zod";

export const CreateLessonNoteSchema = z.object({
	ski_day_id: z.string().min(1),
	run_id: z.string().min(1).nullable().optional(),
	client_id: z.string().min(1),
	drill_ids: z.array(z.string().min(1)).default([]),
	outcome_rating: z.coerce.number().int().min(1).max(5).nullable().optional(),
	body: z.string().nullable().optional(),
	where_to_next: z.string().nullable().optional(),
});
export type CreateLessonNoteInput = z.infer<typeof CreateLessonNoteSchema>;
