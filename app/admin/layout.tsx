import type { Metadata } from "next";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "ניהול", template: "%s | ניהול LAMMA" },
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";
// Run the admin server code in Frankfurt, next to the Firestore database (Tel Aviv / Europe).
export const preferredRegion = "fra1";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="ad">{children}</div>;
}
