"use server";

import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth } from "@/lib/admin/firebase";
import { getUser, listUsers, requireManager, updateUser, isManager } from "@/lib/admin/users";
import type { FormState } from "./auth-actions";

type Action = "approve" | "revoke" | "block" | "unblock" | "reset-2fa";

export async function manageUserAction(uid: string, action: Action): Promise<FormState> {
  const me = await requireManager();
  const target = await getUser(uid);
  if (!target) return { error: "המשתמש לא נמצא." };

  const removesAccess = action === "revoke" || action === "block";
  if (removesAccess && target.uid === me.uid) return { error: "אי אפשר להסיר את ההרשאה של עצמך." };
  if (removesAccess && isManager(target)) {
    const managers = (await listUsers()).filter(isManager);
    if (managers.length <= 1) return { error: "חייב להישאר לפחות מנהל אחד." };
  }

  const bump = { sessionVersion: FieldValue.increment(1) };
  switch (action) {
    case "approve":
      await updateUser(uid, { role: "admin", status: "active" });
      break;
    case "revoke":
      await updateUser(uid, { role: "none", status: "pending", ...bump });
      break;
    case "block":
      await updateUser(uid, { role: "none", status: "blocked", ...bump });
      await adminAuth().updateUser(uid, { disabled: true });
      break;
    case "unblock":
      await updateUser(uid, { status: "pending" });
      await adminAuth().updateUser(uid, { disabled: false });
      break;
    case "reset-2fa":
      await updateUser(uid, {
        totpEnabled: false,
        totpSecretEnc: FieldValue.delete(),
        pendingTotpSecretEnc: FieldValue.delete(),
        lastTotpStep: FieldValue.delete(),
        failedTotp: 0,
        lockedUntil: FieldValue.delete(),
        ...bump,
      });
      break;
  }
  revalidatePath("/admin/users");
  const done: Record<Action, string> = {
    approve: "המשתמש אושר כמנהל.",
    revoke: "ההרשאה הוסרה.",
    block: "המשתמש נחסם.",
    unblock: "החסימה הוסרה. המשתמש ממתין לאישור.",
    "reset-2fa": "האימות הדו־שלבי אופס. המשתמש יגדיר אותו מחדש בכניסה הבאה.",
  };
  return { ok: done[action] };
}
