import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/db/client";
import { connectStrava } from "@/lib/ingest/strava/oauth";

export async function GET(request: NextRequest) {
	const url = new URL(request.url);
	const code = url.searchParams.get("code");
	const state = url.searchParams.get("state");
	const error = url.searchParams.get("error");

	const cookieStore = await cookies();
	const expectedState = cookieStore.get("strava_oauth_state")?.value;
	cookieStore.delete("strava_oauth_state");

	if (error) {
		return NextResponse.redirect(new URL(`/connect?status=error&reason=${encodeURIComponent(error)}`, request.url));
	}
	if (!code || !state || state !== expectedState) {
		return NextResponse.redirect(new URL("/connect?status=error&reason=invalid_state", request.url));
	}

	const env = await getEnv();
	try {
		await connectStrava(env, code);
	} catch (err) {
		console.error("Strava connect failed", err);
		return NextResponse.redirect(new URL("/connect?status=error&reason=exchange_failed", request.url));
	}

	return NextResponse.redirect(new URL("/connect?status=success", request.url));
}
