/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { AdminUser } from "@/lib/admin/users";
import { logoutAction } from "./auth-actions";

export function AdminHeader({ user, active }: { user: AdminUser; active: "dashboard" | "users" }) {
  return (
    <header className="ad-top">
      <Link href="/admin" className="ad-top-logo" aria-label="דשבורד">
        <img src="/brand/logo-header.svg" alt="LAMMA Cafe" />
        <span>ניהול</span>
      </Link>
      <nav className="ad-top-nav">
        <Link href="/admin" className={active === "dashboard" ? "is-on" : ""}>דשבורד</Link>
        <Link href="/admin/users" className={active === "users" ? "is-on" : ""}>משתמשים</Link>
      </nav>
      <div className="ad-top-user">
        <span title={user.email}>{user.name || user.email}</span>
        <form action={logoutAction}><button type="submit" className="ad-link">יציאה</button></form>
      </div>
    </header>
  );
}
