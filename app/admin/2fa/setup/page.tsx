/* eslint-disable @next/next/no-img-element */
import { redirect } from "next/navigation";
import { currentUser, updateUser } from "@/lib/admin/users";
import { decrypt, encrypt } from "@/lib/admin/crypto";
import { enrollmentQr, formatSecret, newSecret } from "@/lib/admin/totp";
import { confirmSetupAction, logoutAction } from "../../auth-actions";
import { AuthShell } from "../../auth-shell";
import { ActionForm, CodeInput } from "../../ui";

export const metadata = { title: "הגדרת אימות דו־שלבי" };

export default async function TotpSetupPage() {
  const current = await currentUser();
  if (!current) redirect("/admin/login");
  const { user } = current;
  if (user.totpEnabled) redirect(current.session.stage === "full" ? "/admin" : "/admin/2fa");

  let secret: string;
  if (user.pendingTotpSecretEnc) {
    secret = decrypt(user.pendingTotpSecretEnc);
  } else {
    secret = newSecret();
    await updateUser(user.uid, { pendingTotpSecretEnc: encrypt(secret) });
  }
  const { qr, uri } = await enrollmentQr(secret, user.email);

  return (
    <AuthShell title="הגדרת אימות דו־שלבי" subtitle="חד־פעמי. מעכשיו כל כניסה תדרוש גם קוד מהטלפון." step="LAMMA ADMIN">
      <ol className="ad-steps">
        <li>
          <b>מתקינים אפליקציה</b>
          <span>Google Authenticator, Microsoft Authenticator או כל אפליקציה דומה.</span>
        </li>
        <li>
          <b>סורקים את הקוד</b>
          <span>באפליקציה: ״+״ ← ״סריקת קוד QR״.</span>
          <a href={uri} className="ad-qr" aria-label="פתיחה באפליקציית Authenticator בטלפון הזה">
            <img src={qr} alt="קוד QR לחיבור אפליקציית Authenticator" width={200} height={200} />
          </a>
          <details className="ad-manual">
            <summary>לא מצליחים לסרוק? הזנה ידנית</summary>
            <p>חשבון: <code dir="ltr">{user.email}</code></p>
            <p>מפתח: <code dir="ltr" className="ad-secret">{formatSecret(secret)}</code></p>
            <p>סוג: מבוסס זמן (Time based)</p>
          </details>
        </li>
        <li>
          <b>מקלידים את הקוד שמופיע באפליקציה</b>
        </li>
      </ol>
      <ActionForm action={confirmSetupAction} submit="הפעלת אימות דו־שלבי" pending="מאמת…">
        <CodeInput />
      </ActionForm>
      <form action={logoutAction} className="ad-alt">
        <button className="ad-link" type="submit">יציאה</button>
      </form>
    </AuthShell>
  );
}
