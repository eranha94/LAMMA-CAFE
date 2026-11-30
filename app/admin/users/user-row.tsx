"use client";

import { useState, useTransition } from "react";
import { manageUserAction } from "../user-actions";

type Row = {
  uid: string;
  name: string;
  email: string;
  role: "admin" | "none";
  status: "pending" | "active" | "blocked";
  totpEnabled: boolean;
  lastLoginAt?: number;
};

type Action = Parameters<typeof manageUserAction>[1];

const LABELS: Record<Action, string> = {
  approve: "אישור כמנהל",
  revoke: "הסרת הרשאה",
  block: "חסימה",
  unblock: "ביטול חסימה",
  "reset-2fa": "איפוס אימות",
};

export function UserRow({ user, isMe }: { user: Row; isMe: boolean }) {
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState<Action | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const run = (action: Action) =>
    start(async () => {
      const result = await manageUserAction(user.uid, action);
      setMessage({ text: result.error ?? result.ok ?? "", error: !!result.error });
      setConfirm(null);
    });

  const actions: Action[] = [];
  if (user.status === "pending") actions.push("approve", "block");
  if (user.status === "active" && !isMe) actions.push("revoke", "block");
  if (user.status === "blocked") actions.push("unblock");
  if (user.totpEnabled && !isMe) actions.push("reset-2fa");

  const status =
    user.status === "active" && user.role === "admin" ? <span className="ad-pill is-rev">מנהל</span>
    : user.status === "blocked" ? <span className="ad-pill is-exp">חסום</span>
    : <span className="ad-pill is-wait">ממתין לאישור</span>;

  return (
    <tr>
      <td>{user.name || "—"} {isMe && <small className="ad-muted">(את/ה)</small>}</td>
      <td dir="ltr" className="ad-ltr">{user.email}</td>
      <td>{status}</td>
      <td>{user.totpEnabled ? "✓ מוגדר" : <span className="ad-muted">לא הוגדר</span>}</td>
      <td className="ad-muted ad-nowrap">{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" }) : "—"}</td>
      <td className="ad-actions">
        {actions.map((action) =>
          confirm === action ? (
            <span key={action} className="ad-confirm">
              <button className="ad-link is-danger" disabled={busy} onClick={() => run(action)}>{LABELS[action]}?</button>
              <button className="ad-link" onClick={() => setConfirm(null)}>ביטול</button>
            </span>
          ) : (
            <button
              key={action}
              className={`ad-link ${action === "approve" ? "is-primary" : action === "block" || action === "revoke" ? "is-danger" : ""}`}
              disabled={busy}
              onClick={() => (action === "approve" || action === "unblock" ? run(action) : setConfirm(action))}
            >
              {LABELS[action]}
            </button>
          ),
        )}
        {message && <small className={message.error ? "ad-err" : "ad-ok"}>{message.text}</small>}
      </td>
    </tr>
  );
}
