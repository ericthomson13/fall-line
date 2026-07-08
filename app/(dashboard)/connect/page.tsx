import { getProviderAccount } from "@/lib/db/queries";

export default async function ConnectPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string; reason?: string }>;
}) {
	const { status, reason } = await searchParams;
	const account = await getProviderAccount("strava");

	return (
		<div className="max-w-md space-y-4">
			<h1 className="text-xl font-semibold">Connect Strava</h1>

			{status === "success" && <p className="text-sm text-green-600 dark:text-green-400">Connected.</p>}
			{status === "error" && (
				<p className="text-sm text-red-600 dark:text-red-400">Connection failed{reason ? `: ${reason}` : "."}</p>
			)}

			{account ? (
				<p className="text-sm opacity-80">
					Strava is connected{account.athlete_id ? ` (athlete ${account.athlete_id})` : ""}. Token expires{" "}
					{account.token_expires_at ? new Date(account.token_expires_at).toLocaleString() : "—"}.
				</p>
			) : (
				<p className="text-sm opacity-70">Not connected yet.</p>
			)}

			<a
				href="/api/strava/connect"
				className="inline-block rounded bg-black px-3 py-1.5 text-sm text-white dark:bg-white dark:text-black"
			>
				{account ? "Reconnect Strava" : "Connect Strava"}
			</a>
		</div>
	);
}
