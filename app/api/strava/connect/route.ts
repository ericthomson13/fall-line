import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getEnv } from "@/lib/db/client";
import { buildAuthorizeUrl } from "@/lib/ingest/strava/oauth";

export async function GET() {
	const env = await getEnv();
	const state = crypto.randomUUID();

	const cookieStore = await cookies();
	cookieStore.set("strava_oauth_state", state, {
		httpOnly: true,
		secure: env.NEXTJS_ENV !== "development",
		sameSite: "lax",
		maxAge: 600,
		path: "/",
	});

	return NextResponse.redirect(buildAuthorizeUrl(env, state));
}
