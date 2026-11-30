"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth } from "@/lib/admin/firebase";
import { verifyPassword } from "@/lib/admin/identity";
import { endSession, readSession, startSession } from "@/lib/admin/session";
import { createProfile, getUser, rateLimit, updateUser } from "@/lib/admin/users";
import { decrypt, encrypt } from "@/lib/admin/crypto";
import { verifyCode } from "@/lib/admin/totp";

export type FormState = { error?: string; ok?: string };

const MAX_TOTP_FAILURES = 5;
const LOCK_MINUTES = 15;

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const name = field(form, "name");
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  if (name.length < 2) return { error: "נא למלא שם מלא." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "כתובת האימייל לא תקינה." };
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
    return { error: "הסיסמה צריכה להכיל לפחות 10 תווים, כולל אותיות ומספרים." };
  if (password !== confirm) return { error: "הסיסמאות לא תואמות." };
  if (!(await rateLimit(`register:${await clientIp()}`, 5, 3600))) return { error: "יותר מדי ניסיונות. נסו שוב בעוד שעה." };

  let uid: string;
  try {
    uid = (await adminAuth().createUser({ email, password, displayName: name })).uid;
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (code.includes("email-already-exists")) return { error: "כתובת זו כבר רשומה. אפשר להתחבר." };
    if (code.includes("invalid-password")) return { error: "הסיסמה לא עומדת בדרישות." };
    console.error("[admin] register failed", error);
    return { error: "ההרשמה נכשלה. נסו שוב." };
  }

  const user = await createProfile(uid, email, name);
  await startSession(uid, "pre", user.sessionVersion);
  redirect("/admin/2fa/setup");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "נא למלא אימייל וסיסמה." };

  const ip = await clientIp();
  const allowed = (await rateLimit(`login:${email}`, 8, 900)) && (await rateLimit(`login-ip:${ip}`, 30, 900));
  if (!allowed) return { error: "יותר מדי ניסיונות התחברות. נסו שוב בעוד 15 דקות." };

  const result = await verifyPassword(email, password);
  if (!result.ok) {
    if (result.reason === "too-many") return { error: "החשבון ננעל זמנית בגלל ניסיונות רבים. נסו שוב מאוחר יותר." };
    if (result.reason === "error") return { error: "שגיאת התחברות. נסו שוב בעוד רגע." };
    return { error: "אימייל או סיסמה שגויים." };
  }

  let user = await getUser(result.uid);
  if (!user) {
    const record = await adminAuth().getUser(result.uid);
    user = await createProfile(result.uid, email, record.displayName ?? "");
  }
  if (user.status === "blocked") return { error: "אימייל או סיסמה שגויים." };

  await startSession(user.uid, "pre", user.sessionVersion);
  redirect(user.totpEnabled ? "/admin/2fa" : "/admin/2fa/setup");
}

export async function confirmSetupAction(_: FormState, form: FormData): Promise<FormState> {
  const session = await readSession();
  if (!session) redirect("/admin/login");
  const user = await getUser(session.uid);
  if (!user || user.sessionVersion !== session.sv || user.status === "blocked") redirect("/admin/login");
  if (user.totpEnabled) redirect("/admin/2fa");
  if (!user.pendingTotpSecretEnc) return { error: "פג תוקף הקוד. רעננו את הדף." };
  if (!(await rateLimit(`totp-setup:${user.uid}`, 10, 900))) return { error: "יותר מדי ניסיונות. נסו שוב בעוד 15 דקות." };

  const secret = decrypt(user.pendingTotpSecretEnc);
  const step = verifyCode(secret, field(form, "code"));
  if (step === null) return { error: "הקוד שגוי. ודאו שהשעון בטלפון מכוון אוטומטית ונסו את הקוד הבא." };

  await updateUser(user.uid, {
    totpSecretEnc: encrypt(secret),
    pendingTotpSecretEnc: FieldValue.delete(),
    totpEnabled: true,
    lastTotpStep: step,
    failedTotp: 0,
    lastLoginAt: FieldValue.serverTimestamp(),
  });
  await startSession(user.uid, "full", user.sessionVersion);
  redirect("/admin");
}

export async function verifyTotpAction(_: FormState, form: FormData): Promise<FormState> {
  const session = await readSession();
  if (!session) redirect("/admin/login");
  const user = await getUser(session.uid);
  if (!user || user.sessionVersion !== session.sv || user.status === "blocked") redirect("/admin/login");
  if (!user.totpEnabled || !user.totpSecretEnc) redirect("/admin/2fa/setup");

  if (user.lockedUntil && user.lockedUntil > Date.now()) {
    const minutes = Math.ceil((user.lockedUntil - Date.now()) / 60000);
    return { error: `יותר מדי קודים שגויים. נסו שוב בעוד ${minutes} דקות.` };
  }

  const step = verifyCode(decrypt(user.totpSecretEnc), field(form, "code"));
  const replay = step !== null && user.lastTotpStep !== undefined && step <= user.lastTotpStep;
  if (step === null || replay) {
    const failures = user.failedTotp + 1;
    await updateUser(user.uid, {
      failedTotp: failures >= MAX_TOTP_FAILURES ? 0 : failures,
      ...(failures >= MAX_TOTP_FAILURES ? { lockedUntil: Date.now() + LOCK_MINUTES * 60000 } : {}),
    });
    if (failures >= MAX_TOTP_FAILURES) return { error: `יותר מדי קודים שגויים. הכניסה ננעלה ל־${LOCK_MINUTES} דקות.` };
    return { error: replay ? "הקוד הזה כבר שומש. חכו לקוד הבא באפליקציה." : "הקוד שגוי. נסו את הקוד שמופיע עכשיו באפליקציה." };
  }

  await updateUser(user.uid, {
    lastTotpStep: step,
    failedTotp: 0,
    lockedUntil: FieldValue.delete(),
    lastLoginAt: FieldValue.serverTimestamp(),
  });
  await startSession(user.uid, "full", user.sessionVersion);
  redirect("/admin");
}

export async function logoutAction() {
  await endSession();
  redirect("/admin/login");
}
