import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "./firebase";
import { readSession, type Session } from "./session";
import { env } from "./env";
import { sha256 } from "./crypto";

export type Role = "admin" | "none";
export type Status = "pending" | "active" | "blocked";

export type AdminUser = {
  uid: string;
  email: string;
  name: string;
  role: Role;
  status: Status;
  totpEnabled: boolean;
  totpSecretEnc?: string;
  pendingTotpSecretEnc?: string;
  lastTotpStep?: number;
  failedTotp: number;
  lockedUntil?: number;
  sessionVersion: number;
  createdAt?: number;
  lastLoginAt?: number;
};

const users = () => firestore().collection("adminUsers");

function toMillis(value: unknown): number | undefined {
  return value instanceof Timestamp ? value.toMillis() : typeof value === "number" ? value : undefined;
}

function fromDoc(uid: string, data: FirebaseFirestore.DocumentData): AdminUser {
  return {
    uid,
    email: data.email ?? "",
    name: data.name ?? "",
    role: data.role === "admin" ? "admin" : "none",
    status: data.status === "active" || data.status === "blocked" ? data.status : "pending",
    totpEnabled: data.totpEnabled === true,
    totpSecretEnc: data.totpSecretEnc,
    pendingTotpSecretEnc: data.pendingTotpSecretEnc,
    lastTotpStep: data.lastTotpStep,
    failedTotp: data.failedTotp ?? 0,
    lockedUntil: toMillis(data.lockedUntil),
    sessionVersion: data.sessionVersion ?? 0,
    createdAt: toMillis(data.createdAt),
    lastLoginAt: toMillis(data.lastLoginAt),
  };
}

export async function getUser(uid: string): Promise<AdminUser | null> {
  const snap = await users().doc(uid).get();
  return snap.exists ? fromDoc(uid, snap.data()!) : null;
}

export async function listUsers(): Promise<AdminUser[]> {
  const snap = await users().orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => fromDoc(doc.id, doc.data()));
}

/** Creates the profile for a new sign-up. Bootstrap managers (ADMIN_EMAILS) are approved immediately. */
export async function createProfile(uid: string, email: string, name: string): Promise<AdminUser> {
  const isBootstrap = env.bootstrapAdmins().includes(email.toLowerCase());
  const data = {
    email: email.toLowerCase(),
    name,
    role: isBootstrap ? "admin" : "none",
    status: isBootstrap ? "active" : "pending",
    totpEnabled: false,
    failedTotp: 0,
    sessionVersion: 0,
    createdAt: FieldValue.serverTimestamp(),
  };
  await users().doc(uid).set(data, { merge: true });
  return fromDoc(uid, { ...data, createdAt: Date.now() });
}

export async function updateUser(uid: string, data: Record<string, unknown>) {
  await users().doc(uid).update(data);
}

export const isManager = (user: AdminUser) => user.role === "admin" && user.status === "active";

/** Session + profile, with the session-version check (revoked sessions die immediately). */
export const currentUser = cache(async (): Promise<{ session: Session; user: AdminUser } | null> => {
  const session = await readSession();
  if (!session) return null;
  const user = await getUser(session.uid);
  if (!user || user.sessionVersion !== session.sv || user.status === "blocked") return null;
  return { session, user };
});

/** Gate for every financial page and action: password + Authenticator code + approved manager. */
export async function requireManager(): Promise<AdminUser> {
  const current = await currentUser();
  if (!current) redirect("/admin/login");
  if (current.session.stage !== "full") redirect(current.user.totpEnabled ? "/admin/2fa" : "/admin/2fa/setup");
  if (!isManager(current.user)) redirect("/admin/pending");
  return current.user;
}

/**
 * Simple fixed-window rate limit stored in Firestore.
 * Returns false when the key has exceeded `limit` hits within `windowSeconds`.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const ref = firestore().collection("adminThrottle").doc(sha256(key));
  return firestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = Date.now();
    const data = snap.data();
    if (!data || now - data.windowStart > windowSeconds * 1000) {
      tx.set(ref, { windowStart: now, count: 1 });
      return true;
    }
    if (data.count >= limit) return false;
    tx.update(ref, { count: data.count + 1 });
    return true;
  });
}
