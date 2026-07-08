import { notFound } from "next/navigation";
import { getSkiDay, listClients, listDrills, listLessonNotes, listRunsForDay } from "@/lib/db/queries";
import { createLessonNoteAction } from "./actions";

export default async function DayPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	const day = await getSkiDay(id);
	if (!day) notFound();

	const [runs, clients, drills, notes] = await Promise.all([
		listRunsForDay(id),
		listClients(),
		listDrills(),
		listLessonNotes({ skiDayId: id }),
	]);

	const notesByRun = new Map<string, typeof notes>();
	for (const note of notes) {
		if (!note.run_id) continue;
		const list = notesByRun.get(note.run_id) ?? [];
		list.push(note);
		notesByRun.set(note.run_id, list);
	}

	return (
		<div className="space-y-8">
			<div>
				<h1 className="text-xl font-semibold">{day.day_date}</h1>
				<p className="text-xs opacity-60">
					{day.context}
					{day.teaching ? " · teaching" : ""}
				</p>
			</div>

			{runs.length === 0 && <p className="text-sm opacity-70">No runs reconstructed for this day yet.</p>}

			<div className="space-y-10">
				{runs.map((run, i) => (
					<section key={run.id} className="rounded-lg border border-black/10 p-4 dark:border-white/10">
						<header className="mb-3 flex items-baseline justify-between">
							<h2 className="font-medium">Run {i + 1}</h2>
							<span className="text-xs opacity-60">
								{new Date(run.start_ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
								{" – "}
								{new Date(run.end_ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
							</span>
						</header>

						<dl className="mb-4 grid grid-cols-3 gap-2 text-xs opacity-80">
							<div>
								<dt className="opacity-60">Vertical</dt>
								<dd>{run.vertical_m != null ? `${Math.round(run.vertical_m)} m` : "—"}</dd>
							</div>
							<div>
								<dt className="opacity-60">Max speed</dt>
								<dd>{run.max_speed != null ? `${run.max_speed.toFixed(1)} m/s` : "—"}</dd>
							</div>
							<div>
								<dt className="opacity-60">Mean slope</dt>
								<dd>{run.mean_slope_deg != null ? `${run.mean_slope_deg.toFixed(1)}°` : "— (Carv not connected yet)"}</dd>
							</div>
						</dl>

						{(notesByRun.get(run.id) ?? []).length > 0 && (
							<ul className="mb-4 space-y-2 text-sm">
								{(notesByRun.get(run.id) ?? []).map((note) => (
									<li key={note.id} className="rounded border border-black/10 p-2 dark:border-white/10">
										<div className="flex items-center justify-between text-xs opacity-60">
											<span>{clients.find((c) => c.id === note.client_id)?.code ?? note.client_id}</span>
											{note.outcome_rating != null && <span>{note.outcome_rating}/5</span>}
										</div>
										{note.drill_names.length > 0 && <div className="text-xs opacity-70">{note.drill_names.join(", ")}</div>}
										{note.body && <p className="mt-1">{note.body}</p>}
										{note.where_to_next && <p className="mt-1 text-xs italic opacity-80">Next: {note.where_to_next}</p>}
									</li>
								))}
							</ul>
						)}

						<details>
							<summary className="cursor-pointer text-sm underline">Add lesson note</summary>
							<form action={createLessonNoteAction} className="mt-3 space-y-3 text-sm">
								<input type="hidden" name="ski_day_id" value={day.id} />
								<input type="hidden" name="run_id" value={run.id} />

								<label className="block">
									<span className="mb-1 block opacity-70">Client</span>
									<select
										name="client_id"
										required
										className="w-full rounded border border-black/20 bg-transparent p-2 dark:border-white/20"
									>
										{clients.map((c) => (
											<option key={c.id} value={c.id}>
												{c.code}
											</option>
										))}
									</select>
								</label>

								<fieldset>
									<legend className="mb-1 opacity-70">Drills</legend>
									<div className="flex flex-wrap gap-3">
										{drills.map((d) => (
											<label key={d.id} className="flex items-center gap-1">
												<input type="checkbox" name="drill_ids" value={d.id} />
												{d.name}
											</label>
										))}
									</div>
								</fieldset>

								<label className="block">
									<span className="mb-1 block opacity-70">Outcome (1–5)</span>
									<select
										name="outcome_rating"
										className="w-full rounded border border-black/20 bg-transparent p-2 dark:border-white/20"
									>
										<option value="">—</option>
										{[1, 2, 3, 4, 5].map((n) => (
											<option key={n} value={n}>
												{n}
											</option>
										))}
									</select>
								</label>

								<label className="block">
									<span className="mb-1 block opacity-70">Notes</span>
									<textarea
										name="body"
										rows={3}
										className="w-full rounded border border-black/20 bg-transparent p-2 dark:border-white/20"
									/>
								</label>

								<label className="block">
									<span className="mb-1 block opacity-70">Where to next</span>
									<textarea
										name="where_to_next"
										rows={2}
										className="w-full rounded border border-black/20 bg-transparent p-2 dark:border-white/20"
									/>
								</label>

								<button type="submit" className="rounded bg-black px-3 py-1.5 text-white dark:bg-white dark:text-black">
									Save note
								</button>
							</form>
						</details>
					</section>
				))}
			</div>
		</div>
	);
}
