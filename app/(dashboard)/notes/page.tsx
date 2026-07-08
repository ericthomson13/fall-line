import { listClients, listDrills, listLessonNotes } from "@/lib/db/queries";

export default async function NotesPage({
	searchParams,
}: {
	searchParams: Promise<{ client?: string; drill?: string }>;
}) {
	const { client, drill } = await searchParams;
	const [clients, drills, notes] = await Promise.all([
		listClients(),
		listDrills(),
		listLessonNotes({ clientId: client || undefined, drillId: drill || undefined }),
	]);

	return (
		<div className="space-y-6">
			<h1 className="text-xl font-semibold">Notes</h1>

			<form className="flex gap-3 text-sm">
				<select
					name="client"
					defaultValue={client ?? ""}
					className="rounded border border-black/20 bg-transparent p-2 dark:border-white/20"
				>
					<option value="">All clients</option>
					{clients.map((c) => (
						<option key={c.id} value={c.id}>
							{c.code}
						</option>
					))}
				</select>
				<select
					name="drill"
					defaultValue={drill ?? ""}
					className="rounded border border-black/20 bg-transparent p-2 dark:border-white/20"
				>
					<option value="">All drills</option>
					{drills.map((d) => (
						<option key={d.id} value={d.id}>
							{d.name}
						</option>
					))}
				</select>
				<button type="submit" className="rounded border border-black/20 px-3 py-2 dark:border-white/20">
					Filter
				</button>
			</form>

			{notes.length === 0 ? (
				<p className="text-sm opacity-70">No notes match.</p>
			) : (
				<ul className="space-y-3 text-sm">
					{notes.map((note) => (
						<li key={note.id} className="rounded border border-black/10 p-3 dark:border-white/10">
							<div className="flex items-center justify-between text-xs opacity-60">
								<span>{clients.find((c) => c.id === note.client_id)?.code}</span>
								<span>{new Date(note.created_at).toLocaleDateString()}</span>
							</div>
							{note.drill_names.length > 0 && <div className="text-xs opacity-70">{note.drill_names.join(", ")}</div>}
							{note.body && <p className="mt-1">{note.body}</p>}
							{note.where_to_next && <p className="mt-1 text-xs italic opacity-80">Next: {note.where_to_next}</p>}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
