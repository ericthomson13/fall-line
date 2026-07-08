import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decryptToken, encryptToken } from "@/lib/crypto/tokens";
import { getProviderAccount, upsertProviderAccount } from "@/lib/db/queries";
import { buildAuthorizeUrl, connectStrava, getValidAccessToken } from "./oauth";

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("buildAuthorizeUrl", () => {
	it("builds a Strava authorize URL with the expected params", () => {
		const url = new URL(buildAuthorizeUrl(env, "state-123"));
		expect(url.origin + url.pathname).toBe("https://www.strava.com/oauth/authorize");
		expect(url.searchParams.get("client_id")).toBe(env.STRAVA_CLIENT_ID);
		expect(url.searchParams.get("redirect_uri")).toBe(env.STRAVA_REDIRECT_URI);
		expect(url.searchParams.get("response_type")).toBe("code");
		expect(url.searchParams.get("scope")).toBe("activity:read_all");
		expect(url.searchParams.get("state")).toBe("state-123");
	});
});

describe("Strava token exchange + refresh (mocked network)", () => {
	beforeEach(() => {
		vi.stubGlobal("fetch", vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	// Runs first, deliberately, before any other test in this file inserts a provider_account row —
	// test isolation here is per-file, not per-test (see README "Tests" section).
	it("getValidAccessToken returns null when Strava hasn't been connected yet", async () => {
		expect(await getValidAccessToken(env)).toBeNull();
	});

	it("connectStrava exchanges the code and stores encrypted tokens", async () => {
		const mockFetch = fetch as unknown as ReturnType<typeof vi.fn>;
		mockFetch.mockResolvedValueOnce(
			jsonResponse({
				token_type: "Bearer",
				access_token: "access-abc",
				refresh_token: "refresh-abc",
				expires_at: Math.floor(Date.now() / 1000) + 3600,
				expires_in: 3600,
				athlete: { id: 42 },
			}),
		);

		await connectStrava(env, "auth-code-123");

		expect(mockFetch).toHaveBeenCalledWith(
			"https://www.strava.com/oauth/token",
			expect.objectContaining({ method: "POST" }),
		);

		const account = await getProviderAccount("strava");
		expect(account?.athlete_id).toBe("42");
		const decrypted = JSON.parse(await decryptToken(account!.encrypted_tokens, env.TOKEN_ENCRYPTION_KEY));
		expect(decrypted).toEqual({ access_token: "access-abc", refresh_token: "refresh-abc" });
	});

	it("getValidAccessToken returns the stored token without refreshing when not near expiry", async () => {
		const encrypted = await encryptToken(
			JSON.stringify({ access_token: "still-valid", refresh_token: "refresh-xyz" }),
			env.TOKEN_ENCRYPTION_KEY,
		);
		await upsertProviderAccount({
			provider: "strava",
			encrypted_tokens: encrypted,
			token_expires_at: new Date(Date.now() + 3600_000).toISOString(),
			athlete_id: "42",
		});

		const token = await getValidAccessToken(env);
		expect(token).toBe("still-valid");
		expect(fetch).not.toHaveBeenCalled();
	});

	it("getValidAccessToken refreshes an expired token and persists the new one", async () => {
		const encrypted = await encryptToken(
			JSON.stringify({ access_token: "old-token", refresh_token: "refresh-xyz" }),
			env.TOKEN_ENCRYPTION_KEY,
		);
		await upsertProviderAccount({
			provider: "strava",
			encrypted_tokens: encrypted,
			token_expires_at: new Date(Date.now() - 1000).toISOString(),
			athlete_id: "42",
		});

		const mockFetch = fetch as unknown as ReturnType<typeof vi.fn>;
		mockFetch.mockResolvedValueOnce(
			jsonResponse({
				token_type: "Bearer",
				access_token: "new-token",
				refresh_token: "new-refresh",
				expires_at: Math.floor(Date.now() / 1000) + 3600,
				expires_in: 3600,
			}),
		);

		const token = await getValidAccessToken(env);
		expect(token).toBe("new-token");

		const account = await getProviderAccount("strava");
		const decrypted = JSON.parse(await decryptToken(account!.encrypted_tokens, env.TOKEN_ENCRYPTION_KEY));
		expect(decrypted.access_token).toBe("new-token");
	});
});
