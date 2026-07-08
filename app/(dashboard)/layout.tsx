import Link from "next/link";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
	return (
		<div className="min-h-screen">
			<nav className="flex items-center gap-6 border-b border-black/10 px-6 py-4 text-sm dark:border-white/10">
				<Link href="/days" className="font-semibold">
					Fall Line
				</Link>
				<Link href="/days" className="hover:underline">
					Days
				</Link>
				<Link href="/clients" className="hover:underline">
					Clients
				</Link>
				<Link href="/notes" className="hover:underline">
					Notes
				</Link>
				<Link href="/sync" className="hover:underline">
					Sync
				</Link>
				<Link href="/connect" className="ml-auto hover:underline">
					Connect Strava
				</Link>
			</nav>
			<main className="mx-auto max-w-3xl p-6">{children}</main>
		</div>
	);
}
