import { notFound } from "next/navigation";
import { getClient, listLessonNotes } from "@/lib/db/queries";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	const client = await getClient(id);
	if (!client) notFound();

	// newest-first; the most recent note that set a where_to_next is the standing plan (ARCHITECTURE.md §3).
	const notes = await listLessonNotes({ clientId: id });
	const standingPlan = notes.find((n) => n.where_to_next)?.where_to_next ?? null;

	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-xl font-semibold">{client.code}</h1>
				{client.ability_level && <p className="text-xs opacity-60">{client.ability_level}</p>}
			</div>

			{standingPlan && (
				<div className="rounded-lg border border-black/20 p-4 dark:border-white/20">
					<div className="mb-1 text-xs uppercase tracking-wide opacity-60">Standing plan</div>
					<p className="text-sm">{standingPlan}</p>
				</div>
			)}

			<div>
				<h2 className="mb-2 text-sm font-medium opacity-70">History</h2>
				{notes.length === 0 ? (
					<p className="text-sm opacity-70">No lesson notes yet.</p>
				) : (
					<ul className="space-y-3">
						{notes.map((note) => (
							<li key={note.id} className="rounded border border-black/10 p-3 text-sm dark:border-white/10">
								<div className="flex items-center justify-between text-xs opacity-60">
									<span>{new Date(note.created_at).toLocaleDateString()}</span>
									{note.outcome_rating != null && <span>{note.outcome_rating}/5</span>}
								</div>
								{note.drill_names.length > 0 && <div className="text-xs opacity-70">{note.drill_names.join(", ")}</div>}
								{note.body && <p className="mt-1">{note.body}</p>}
								{note.where_to_next && <p className="mt-1 text-xs italic opacity-80">Next: {note.where_to_next}</p>}
							</li>
						))}
					</ul>
				)}
			</div>
		</div>
	);
}
