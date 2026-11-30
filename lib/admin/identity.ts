import "server-only";
import { env } from "./env";

/**
 * Password check through the Firebase Auth REST API, called from the server only.
 * Firebase stores and hashes the passwords; this app never stores one.
 */

type SignInResult = { ok: true; uid: string } | { ok: false; reason: "invalid" | "disabled" | "too-many" | "error" };

function endpoint(method: string): string {
  const emulator = env.authEmulatorHost();
  const base = emulator ? `http://${emulator}/identitytoolkit.googleapis.com` : "https://identitytoolkit.googleapis.com";
  return `${base}/v1/accounts:${method}?key=${encodeURIComponent(env.firebaseApiKey())}`;
}

export async function verifyPassword(email: string, password: string): Promise<SignInResult> {
  try {
    const response = await fetch(endpoint("signInWithPassword"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
      cache: "no-store",
    });
    const data = (await response.json()) as { localId?: string; error?: { message?: string } };
    if (response.ok && data.localId) return { ok: true, uid: data.localId };

    const message = data.error?.message ?? "";
    if (message.startsWith("USER_DISABLED")) return { ok: false, reason: "disabled" };
    if (message.startsWith("TOO_MANY_ATTEMPTS")) return { ok: false, reason: "too-many" };
    if (/INVALID|EMAIL_NOT_FOUND|PASSWORD/.test(message)) return { ok: false, reason: "invalid" };
    console.error("[admin] sign-in failed", message);
    return { ok: false, reason: "error" };
  } catch (error) {
    console.error("[admin] sign-in request failed", error);
    return { ok: false, reason: "error" };
  }
}
