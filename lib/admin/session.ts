import "server-only";
import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { env } from "./env";

/**
 * Two kinds of session cookie:
 *  - "pre":  password was correct, the Authenticator code is still missing (10 minutes).
 *  - "full": password + Authenticator code (12 hours).
 * Only a "full" session can ever reach financial data.
 */

export const COOKIE = "lamma_admin";
const PRE_TTL = 10 * 60;
const FULL_TTL = 12 * 60 * 60;

export type Stage = "pre" | "full";
export type Session = { uid: string; stage: Stage; sv: number };

const key = () => new TextEncoder().encode(env.sessionSecret());

export async function startSession(uid: string, stage: Stage, sessionVersion: number) {
  const ttl = stage === "full" ? FULL_TTL : PRE_TTL;
  const token = await new SignJWT({ stage, sv: sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(uid)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .setAudience("lamma-admin")
    .sign(key());

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction(),
    sameSite: "strict",
    path: "/",
    maxAge: ttl,
  });
}

export async function readSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { audience: "lamma-admin", algorithms: ["HS256"] });
    const stage = payload.stage === "full" ? "full" : payload.stage === "pre" ? "pre" : null;
    if (!payload.sub || !stage || typeof payload.sv !== "number") return null;
    return { uid: payload.sub, stage, sv: payload.sv };
  } catch {
    return null;
  }
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}
