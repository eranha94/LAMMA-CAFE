import "server-only";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";

/** RFC 6238 TOTP: 6 digits, 30 seconds, SHA-1 — what Google Authenticator / Microsoft Authenticator expect. */

const ISSUER = "LAMMA Cafe";

function build(secretBase32: string, label: string) {
  return new OTPAuth.TOTP({
    issuer: ISSUER,
    label,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secretBase32),
  });
}

export function newSecret(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

export async function enrollmentQr(secretBase32: string, email: string) {
  const uri = build(secretBase32, email).toString();
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 240, color: { dark: "#29140d", light: "#ffffff" } });
  return { uri, qr };
}

/**
 * Returns the time-step the code belongs to, or null when invalid.
 * Accepts the previous/next 30-second window to tolerate clock drift.
 */
export function verifyCode(secretBase32: string, code: string): number | null {
  const token = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(token)) return null;
  const totp = build(secretBase32, "check");
  const delta = totp.validate({ token, window: 1 });
  if (delta === null) return null;
  return Math.floor(Date.now() / 1000 / 30) + delta;
}

/** Groups the base32 secret in fours for manual entry. */
export const formatSecret = (secret: string) => secret.replace(/(.{4})/g, "$1 ").trim();
