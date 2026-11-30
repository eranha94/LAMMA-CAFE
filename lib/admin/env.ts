import "server-only";

/**
 * Server-only configuration for the admin area.
 * All values come from environment variables (set them in Vercel → Settings → Environment Variables).
 * See ADMIN_SETUP.md for how to obtain each one.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See ADMIN_SETUP.md.`);
  return value;
}

export const env = {
  /** Firebase Web API key (Project settings → General). Used only on the server to verify passwords. */
  firebaseApiKey: () => required("FIREBASE_API_KEY"),
  /** Firebase project id, e.g. "lamma-cafe". */
  firebaseProjectId: () => required("FIREBASE_PROJECT_ID"),
  /**
   * Service account key (Project settings → Service accounts → Generate new private key).
   * Paste the JSON file's content as-is into FIREBASE_SERVICE_ACCOUNT (base64 also accepted).
   */
  firebaseServiceAccount: (): Record<string, string> | null => {
    const raw = (process.env.FIREBASE_SERVICE_ACCOUNT ?? process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 ?? "").trim();
    if (!raw) return null;
    return JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
  },
  /** Random string, at least 32 characters. Signs the login session cookie. */
  sessionSecret: () => {
    const value = required("ADMIN_SESSION_SECRET");
    if (value.length < 32) throw new Error("ADMIN_SESSION_SECRET must be at least 32 characters.");
    return value;
  },
  /** 64 hex characters (32 bytes). Encrypts the Authenticator secrets stored in the database. */
  totpKey: () => {
    const value = required("ADMIN_TOTP_KEY");
    if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error("ADMIN_TOTP_KEY must be 64 hex characters.");
    return Buffer.from(value, "hex");
  },
  /** Comma-separated e-mails that become managers automatically when they register. */
  bootstrapAdmins: () =>
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  /** Local testing against the Firebase emulator. Never set in production. */
  authEmulatorHost: () => process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "",
  isProduction: () => process.env.NODE_ENV === "production",
};
