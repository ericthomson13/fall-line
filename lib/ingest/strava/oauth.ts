import { decryptToken, encryptToken } from "@/lib/crypto/tokens";
import { getProviderAccount, upsertProviderAccount } from "@/lib/db/queries";
import { StravaTokenResponseSchema, type StravaTokenResponse } from "@/lib/schemas/strava";

const AUTHORIZE_URL = "https://www.strava.com/oauth/authorize";
const TOKEN_URL = "https://www.strava.com/oauth/token";

// activity:read_all is required to see private activities (most ski days).
const SCOPE = "activity:read_all";

export function buildAuthorizeUrl(env: CloudflareEnv, state: string): string {
	const url = new URL(AUTHORIZE_URL);
	url.searchParams.set("client_id", env.STRAVA_CLIENT_ID);
	url.searchParams.set("redirect_uri", env.STRAVA_REDIRECT_URI);
	url.searchParams.set("response_type", "code");
	url.searchParams.set("approval_prompt", "auto");
	url.searchParams.set("scope", SCOPE);
	url.searchParams.set("state", state);
	return url.toString();
}

async function requestToken(env: CloudflareEnv, body: Record<string, string>): Promise<StravaTokenResponse> {
	const res = await fetch(TOKEN_URL, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			client_id: env.STRAVA_CLIENT_ID,
			client_secret: env.STRAVA_CLIENT_SECRET,
			...body,
		}),
	});
	if (!res.ok) {
		throw new Error(`Strava token request failed: ${res.status} ${await res.text()}`);
	}
	return StravaTokenResponseSchema.parse(await res.json());
}

async function storeToken(env: CloudflareEnv, token: StravaTokenResponse): Promise<void> {
	const encrypted = await encryptToken(
		JSON.stringify({ access_token: token.access_token, refresh_token: token.refresh_token }),
		env.TOKEN_ENCRYPTION_KEY,
	);
	await upsertProviderAccount({
		provider: "strava",
		encrypted_tokens: encrypted,
		token_expires_at: new Date(token.expires_at * 1000).toISOString(),
		athlete_id: token.athlete?.id ? String(token.athlete.id) : undefined,
	});
}

/** Exchanges an OAuth2 authorization code for tokens and persists them (encrypted) in provider_account. */
export async function connectStrava(env: CloudflareEnv, code: string): Promise<void> {
	const token = await requestToken(env, { code, grant_type: "authorization_code" });
	await storeToken(env, token);
}

async function refresh(env: CloudflareEnv, refreshToken: string): Promise<StravaTokenResponse> {
	const token = await requestToken(env, { refresh_token: refreshToken, grant_type: "refresh_token" });
	await storeToken(env, token);
	return token;
}

/**
 * Returns a valid Strava access token, refreshing it first if it has
 * expired. Returns null if Strava hasn't been connected yet.
 */
export async function getValidAccessToken(env: CloudflareEnv): Promise<string | null> {
	const account = await getProviderAccount("strava");
	if (!account) return null;

	const decrypted = JSON.parse(await decryptToken(account.encrypted_tokens, env.TOKEN_ENCRYPTION_KEY)) as {
		access_token: string;
		refresh_token: string;
	};

	const expiresAt = account.token_expires_at ? new Date(account.token_expires_at).getTime() : 0;
	if (expiresAt > Date.now() + 60_000) {
		return decrypted.access_token;
	}

	const refreshed = await refresh(env, decrypted.refresh_token);
	return refreshed.access_token;
}
