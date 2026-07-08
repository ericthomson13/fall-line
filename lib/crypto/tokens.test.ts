import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "./tokens";

const KEY = "OY0v2n7z1c1HoPoLqvvscIoRYB0Mf+pLR6AHJc1lMQo="; // test-only, not a real secret

describe("encryptToken / decryptToken", () => {
	it("round-trips a plaintext string", async () => {
		const plaintext = JSON.stringify({ access_token: "abc", refresh_token: "def" });
		const encrypted = await encryptToken(plaintext, KEY);
		expect(encrypted).not.toBe(plaintext);
		const decrypted = await decryptToken(encrypted, KEY);
		expect(decrypted).toBe(plaintext);
	});

	it("produces different ciphertext each time (random IV)", async () => {
		const a = await encryptToken("same plaintext", KEY);
		const b = await encryptToken("same plaintext", KEY);
		expect(a).not.toBe(b);
	});

	it("rejects a key that doesn't decode to 32 bytes", async () => {
		await expect(encryptToken("x", "dG9vc2hvcnQ=")).rejects.toThrow(/32 bytes/);
	});

	it("fails to decrypt with the wrong key", async () => {
		const encrypted = await encryptToken("secret", KEY);
		const otherKey = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
		await expect(decryptToken(encrypted, otherKey)).rejects.toThrow();
	});
});
