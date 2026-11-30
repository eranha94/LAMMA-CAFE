import { NextResponse, type NextRequest } from "next/server";
import { currentUser, isManager } from "@/lib/admin/users";
import { getVatRate, listEntries, netOf } from "@/lib/admin/finance";
import { categoryById, methodLabel } from "@/lib/admin/finance-config";
import { isIso } from "@/lib/admin/periods";

export const dynamic = "force-dynamic";
export const preferredRegion = "fra1";

const cell = (value: string | number) => {
  const text = String(value);
  // Neutralise spreadsheet formulas and quote everything.
  const safe = /^[=+\-@\t\r]/.test(text) && typeof value === "string" ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const current = await currentUser();
  if (!current || current.session.stage !== "full" || !isManager(current.user)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const from = request.nextUrl.searchParams.get("from") ?? "";
  const to = request.nextUrl.searchParams.get("to") ?? "";
  if (!isIso(from) || !isIso(to)) return new NextResponse("Bad range", { status: 400 });

  const [vatRate, entries] = await Promise.all([getVatRate(), listEntries(from, to)]);
  const rows = [
    ["תאריך", "סוג", "קטגוריה / אמצעי תשלום", "עלות מכר", "ספק", "הערה", "סכום כפי שהוזן", "כולל מע״מ", "סכום לפני מע״מ"],
    ...entries
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => [
        e.date,
        e.type === "revenue" ? "הכנסה" : "הוצאה",
        e.type === "revenue" ? methodLabel(e.method ?? "other") : categoryById(e.category ?? "")?.label ?? "",
        e.type === "expense" && categoryById(e.category ?? "")?.cogs ? "כן" : "",
        e.supplier ?? "",
        e.note ?? "",
        (e.amount / 100).toFixed(2),
        e.vatIncluded ? "כן" : "לא",
        (netOf(e, vatRate, true) / 100).toFixed(2),
      ]),
  ];
  const csv = "﻿" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="lamma-finance-${from}_${to}.csv"`,
      "cache-control": "no-store",
    },
  });
}
