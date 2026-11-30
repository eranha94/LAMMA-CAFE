import { redirect } from "next/navigation";
import { currentUser, isManager } from "@/lib/admin/users";
import { logoutAction } from "../auth-actions";
import { AuthShell } from "../auth-shell";

export const metadata = { title: "ממתין לאישור" };

export default async function PendingPage() {
  const current = await currentUser();
  if (!current) redirect("/admin/login");
  if (current.session.stage !== "full") redirect(current.user.totpEnabled ? "/admin/2fa" : "/admin/2fa/setup");
  if (isManager(current.user)) redirect("/admin");

  return (
    <AuthShell title="החשבון ממתין לאישור" subtitle={`שלום ${current.user.name || current.user.email}. החשבון והאימות הדו־שלבי מוכנים.`} step="LAMMA ADMIN">
      <p className="ad-sub">הגישה לנתונים תיפתח אחרי שמנהל יאשר את החשבון. אפשר לחזור לכאן מאוחר יותר.</p>
      <form action={logoutAction}>
        <button className="ad-btn ad-btn-ghost" type="submit">יציאה</button>
      </form>
    </AuthShell>
  );
}
