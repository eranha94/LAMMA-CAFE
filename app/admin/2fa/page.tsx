import { redirect } from "next/navigation";
import { currentUser } from "@/lib/admin/users";
import { logoutAction, verifyTotpAction } from "../auth-actions";
import { AuthShell } from "../auth-shell";
import { ActionForm, CodeInput } from "../ui";

export const metadata = { title: "אימות דו־שלבי" };

export default async function TotpPage() {
  const current = await currentUser();
  if (!current) redirect("/admin/login");
  if (!current.user.totpEnabled) redirect("/admin/2fa/setup");
  if (current.session.stage === "full") redirect("/admin");

  return (
    <AuthShell title="אימות דו־שלבי" subtitle="שלב 2 מתוך 2: פתחו את אפליקציית ה־Authenticator והקלידו את הקוד של LAMMA Cafe." step="LAMMA ADMIN">
      <ActionForm action={verifyTotpAction} submit="כניסה" pending="מאמת…">
        <CodeInput />
      </ActionForm>
      <form action={logoutAction} className="ad-alt">
        <button className="ad-link" type="submit">ביטול וחזרה לכניסה</button>
      </form>
      <p className="ad-hint">איבדתם את הטלפון? מנהל אחר יכול לאפס לכם את האימות במסך המשתמשים.</p>
    </AuthShell>
  );
}
