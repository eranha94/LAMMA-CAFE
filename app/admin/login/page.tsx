import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/admin/users";
import { loginAction } from "../auth-actions";
import { AuthShell } from "../auth-shell";
import { ActionForm } from "../ui";

export const metadata = { title: "כניסה" };

export default async function LoginPage() {
  const current = await currentUser();
  if (current?.session.stage === "full") redirect("/admin");

  return (
    <AuthShell title="כניסה לניהול" subtitle="שלב 1 מתוך 2: אימייל וסיסמה" step="LAMMA ADMIN">
      <ActionForm action={loginAction} submit="המשך" pending="בודק…">
        <label className="ad-field">
          <span>אימייל</span>
          <input name="email" type="email" autoComplete="username" required dir="ltr" />
        </label>
        <label className="ad-field">
          <span>סיסמה</span>
          <input name="password" type="password" autoComplete="current-password" required dir="ltr" />
        </label>
      </ActionForm>
      <p className="ad-alt">אין לך חשבון? <Link href="/admin/register">הרשמה</Link></p>
    </AuthShell>
  );
}
