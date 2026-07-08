import { z } from "zod";

/**
 * Placeholder schema for the AM/PM plan-and-debrief form (backcountry,
 * deferred to v3 — see PLANNING.md §5 and ARCHITECTURE.md §3). This slot
 * exists now so `backcountry_form.payload` has a versioned contract to
 * validate against once wired up; it currently accepts anything.
 *
 * TODO(v3): point this at the am-pm repo's real field shape (fillable PDF
 * extraction, flat-PDF attachment, JSON export, or API — see
 * ARCHITECTURE.md §3 "The AM/PM form").
 */
export const AmPmFormV1Schema = z.object({}).passthrough();
export type AmPmFormV1 = z.infer<typeof AmPmFormV1Schema>;
