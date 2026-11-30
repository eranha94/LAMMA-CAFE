import Link from "next/link";
import { registerAction } from "../auth-actions";
import { AuthShell } from "../auth-shell";
import { ActionForm } from "../ui";

export const metadata = { title: "הרשמה" };

export default function RegisterPage() {
  return (
    <AuthShell
      title="הרשמה"
      subtitle="אחרי ההרשמה תגדירו אימות דו־שלבי. הגישה לנתונים נפתחת רק אחרי אישור של מנהל."
      step="LAMMA ADMIN"
    >
      <ActionForm action={registerAction} submit="יצירת חשבון" pending="יוצר חשבון…">
        <label className="ad-field">
          <span>שם מלא</span>
          <input name="name" autoComplete="name" required maxLength={60} />
        </label>
        <label className="ad-field">
          <span>אימייל</span>
          <input name="email" type="email" autoComplete="email" required dir="ltr" />
        </label>
        <label className="ad-field">
          <span>סיסמה</span>
          <input name="password" type="password" autoComplete="new-password" required minLength={10} dir="ltr" />
          <small>לפחות 10 תווים, כולל אותיות ומספרים</small>
        </label>
        <label className="ad-field">
          <span>אימות סיסמה</span>
          <input name="confirm" type="password" autoComplete="new-password" required minLength={10} dir="ltr" />
        </label>
      </ActionForm>
      <p className="ad-alt">כבר רשומים? <Link href="/admin/login">כניסה</Link></p>
    </AuthShell>
  );
}
