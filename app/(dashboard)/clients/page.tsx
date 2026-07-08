import Link from "next/link";
import { listClients } from "@/lib/db/queries";

// Always reflects live D1 state — must not be statically prerendered at build time.
export const dynamic = "force-dynamic";

export default async function ClientsPage() {
	const clients = await listClients();

	return (
		<div>
			<h1 className="mb-4 text-xl font-semibold">Clients</h1>
			{clients.length === 0 ? (
				<p className="text-sm opacity-70">
					No clients yet. Seed some with client codes only (e.g. <code>JM</code>, <code>AR</code>) — never real names.
				</p>
			) : (
				<ul className="divide-y divide-black/10 dark:divide-white/10">
					{clients.map((c) => (
						<li key={c.id} className="py-3">
							<Link href={`/clients/${c.id}`} className="font-medium hover:underline">
								{c.code}
							</Link>
							{c.ability_level && <span className="ml-2 text-xs opacity-60">{c.ability_level}</span>}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
