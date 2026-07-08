"use client";

export default function DashboardError({ error }: { error: Error & { digest?: string } }) {
	return (
		<div className="space-y-2 text-sm">
			<h1 className="text-lg font-semibold text-red-600 dark:text-red-400">Something went wrong</h1>
			<p className="opacity-80">{error.message}</p>
		</div>
	);
}
