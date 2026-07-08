import Link from "next/link";
import { listSkiDays } from "@/lib/db/queries";

// Always reflects live D1 state — must not be statically prerendered at build time.
export const dynamic = "force-dynamic";

export default async function DaysPage() {
	const days = await listSkiDays();

	return (
		<div>
			<h1 className="mb-4 text-xl font-semibold">Ski days</h1>
			{days.length === 0 ? (
				<p className="text-sm opacity-70">
					No days yet.{" "}
					<Link href="/sync" className="underline">
						Sync a Strava activity
					</Link>{" "}
					to create one.
				</p>
			) : (
				<ul className="divide-y divide-black/10 dark:divide-white/10">
					{days.map((day) => (
						<li key={day.id} className="py-3">
							<Link href={`/days/${day.id}`} className="font-medium hover:underline">
								{day.day_date}
							</Link>
							<span className="ml-2 text-xs opacity-60">
								{day.context}
								{day.teaching ? " · teaching" : ""}
							</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
