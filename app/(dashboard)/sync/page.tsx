import { syncDayAction } from "./actions";

export default function SyncPage() {
	return (
		<div className="max-w-md space-y-4">
			<h1 className="text-xl font-semibold">Sync a day</h1>
			<p className="text-sm opacity-70">
				Pulls one Strava activity, reconstructs runs, and (if Carv is wired up) attaches steepness. Carv ingestion is
				currently a stub — see the checklist in the README — so runs come back without a mean slope until that
				script is pasted in.
			</p>
			<form action={syncDayAction} className="space-y-3 text-sm">
				<label className="block">
					<span className="mb-1 block opacity-70">Date</span>
					<input
						type="date"
						name="date"
						required
						className="w-full rounded border border-black/20 bg-transparent p-2 dark:border-white/20"
					/>
				</label>
				<label className="block">
					<span className="mb-1 block opacity-70">Strava activity ID</span>
					<input
						type="text"
						name="strava_activity_id"
						required
						placeholder="e.g. 12345678901"
						className="w-full rounded border border-black/20 bg-transparent p-2 dark:border-white/20"
					/>
				</label>
				<button type="submit" className="rounded bg-black px-3 py-1.5 text-white dark:bg-white dark:text-black">
					Reconstruct runs
				</button>
			</form>
		</div>
	);
}
