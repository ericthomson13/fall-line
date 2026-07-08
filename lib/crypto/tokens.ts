// AES-256-GCM encryption for provider_account.encrypted_tokens.
// TOKEN_ENCRYPTION_KEY is a base64-encoded 32-byte key (generate with `openssl rand -base64 32`).

const IV_BYTES = 12;

async function importKey(keyB64: string): Promise<CryptoKey> {
	const raw = Uint8Array.from(atob(keyB64), (c) => c.charCodeAt(0));
	if (raw.byteLength !== 32) {
		throw new Error("TOKEN_ENCRYPTION_KEY must decode to 32 bytes (AES-256). Generate with: openssl rand -base64 32");
	}
	return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

function toBase64(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
	return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** Encrypts a plaintext string, returning a base64 payload of iv || ciphertext. */
export async function encryptToken(plaintext: string, keyB64: string): Promise<string> {
	const key = await importKey(keyB64);
	const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
	const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext));
	const combined = new Uint8Array(iv.byteLength + ciphertext.byteLength);
	combined.set(iv, 0);
	combined.set(new Uint8Array(ciphertext), iv.byteLength);
	return toBase64(combined);
}

/** Decrypts a base64 payload of iv || ciphertext produced by encryptToken. */
export async function decryptToken(payloadB64: string, keyB64: string): Promise<string> {
	const key = await importKey(keyB64);
	const combined = fromBase64(payloadB64);
	const iv = combined.slice(0, IV_BYTES);
	const ciphertext = combined.slice(IV_BYTES);
	const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
	return new TextDecoder().decode(plaintext);
}
