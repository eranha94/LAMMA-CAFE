import { listUsers, requireManager } from "@/lib/admin/users";
import { AdminHeader } from "../admin-header";
import { UserRow } from "./user-row";

export const metadata = { title: "משתמשים" };

export default async function UsersPage() {
  const me = await requireManager();
  const users = await listUsers();
  const pending = users.filter((u) => u.status === "pending");

  return (
    <>
      <AdminHeader user={me} active="users" />
      <main className="ad-main">
        <section className="ad-toolbar">
          <div>
            <h1>משתמשים והרשאות</h1>
            <p className="ad-muted">
              רק מנהל מאושר רואה נתונים כספיים. משתמש חדש נרשם, מגדיר אימות דו־שלבי ומחכה לאישור כאן.
            </p>
          </div>
        </section>
        {pending.length > 0 && (
          <p className="ad-banner">{pending.length === 1 ? "משתמש אחד ממתין" : `${pending.length} משתמשים ממתינים`} לאישור.</p>
        )}
        <section className="ad-card">
          <div className="ad-table-scroll">
            <table className="ad-table">
              <thead>
                <tr><th>שם</th><th>אימייל</th><th>סטטוס</th><th>אימות דו־שלבי</th><th>כניסה אחרונה</th><th aria-label="פעולות" /></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <UserRow
                    key={u.uid}
                    isMe={u.uid === me.uid}
                    user={{ uid: u.uid, name: u.name, email: u.email, role: u.role, status: u.status, totpEnabled: u.totpEnabled, lastLoginAt: u.lastLoginAt }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
